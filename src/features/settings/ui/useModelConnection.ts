import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  chooseModel,
  chooseProvider,
  clearChoice,
  connectModel,
  findProvider,
  loadChoice,
  modelsForProvider,
  saveChoice,
  type ModelChoice,
  type ModelOption,
  type Provider,
} from "../model/connection";
import { modelConfigured, subscribeModel } from "../../../app/quireth/wiring";
import {
  deleteModelKey,
  getModelKey,
  hasModelKey,
  setModelKey,
} from "../../../integrations/model/keys";
import { verifyKey } from "../../../integrations/model/verify";

/**
 * The settings screen's view of whether quireth can reach a model.
 *
 * Two facts decide it: a provider and model are chosen, and a key is stored
 * for that provider. The key is looked up rather than kept in this hook —
 * the keychain is the source of truth, and a screen that mirrored it would
 * keep claiming a connection after the key was removed elsewhere.
 *
 * A stored key is not a proven key. Saving one asks the provider's model list
 * whether it is accepted and says so; a provider that is unreachable at that
 * moment still keeps the key, because a network fault at the wrong instant
 * should not throw away what the learner typed.
 */

export type KeyState = "checking" | "stored" | "missing";

export type ModelConnection = {
  choice: ModelChoice | null;
  provider: Provider | undefined;
  model: ModelOption | undefined;
  models: readonly ModelOption[];
  /** What the app layer currently believes, not what this screen intends. */
  configured: boolean;
  keyState: KeyState;
  keyBusy: boolean;
  keyError: string | null;
  keyNotice: string | null;
  selectProvider: (providerId: string) => void;
  selectModel: (modelId: string) => void;
  saveKey: (key: string) => Promise<void>;
  removeKey: () => Promise<void>;
  checkKey: () => Promise<void>;
  forget: () => void;
};

const EMPTY_MODELS: readonly ModelOption[] = [];

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Applies the stored choice without mounting any screen, for app start.
 *
 * A choice with no key is applied as "no model", so quireth keeps refusing
 * instead of starting a turn it cannot authenticate. Safe to call twice.
 */
export async function restoreModelConnection(): Promise<void> {
  const choice = loadChoice();
  if (!choice) {
    connectModel(null);
    return;
  }
  const stored = await hasModelKey(choice.providerId);
  connectModel(stored ? choice : null);
}

export function useModelConnection(): ModelConnection {
  const [choice, setChoice] = useState<ModelChoice | null>(() => loadChoice());
  const [keyState, setKeyState] = useState<KeyState>(() =>
    loadChoice() ? "checking" : "missing",
  );
  const [keyBusy, setKeyBusy] = useState(false);
  const [keyError, setKeyError] = useState<string | null>(null);
  const [keyNotice, setKeyNotice] = useState<string | null>(null);

  const configured = useSyncExternalStore(subscribeModel, modelConfigured);

  const providerId = choice?.providerId ?? null;

  // One lookup per provider, not per model: the key is per provider.
  useEffect(() => {
    if (!providerId) {
      setKeyState("missing");
      return;
    }
    let live = true;
    setKeyState("checking");
    setKeyError(null);
    setKeyNotice(null);
    void hasModelKey(providerId)
      .then((stored) => {
        if (live) setKeyState(stored ? "stored" : "missing");
      })
      .catch((error: unknown) => {
        if (!live) return;
        setKeyState("missing");
        setKeyError(messageOf(error));
      });
    return () => {
      live = false;
    };
  }, [providerId]);

  // Applying is the only effect with side effects outside React. While the key
  // is being checked, the app layer is cleared rather than left pointing at
  // the previous provider — a turn must never run with a half-changed choice.
  useEffect(() => {
    connectModel(choice && keyState === "stored" ? choice : null);
  }, [choice, keyState]);

  const selectProvider = useCallback((nextProviderId: string) => {
    setChoice((current) => chooseProvider(current, nextProviderId));
  }, []);

  const selectModel = useCallback((nextModelId: string) => {
    setChoice((current) => chooseModel(current, nextModelId));
  }, []);

  // Persistence is an effect, not part of the updater: StrictMode invokes
  // updaters twice, and a storage write is not a pure calculation.
  useEffect(() => {
    if (choice) saveChoice(choice);
  }, [choice]);

  const saveKey = useCallback(
    async (key: string) => {
      if (!choice) return;
      const target = choice.providerId;
      setKeyBusy(true);
      setKeyError(null);
      setKeyNotice(null);
      try {
        await setModelKey(target, key);
        setKeyState("stored");
        setKeyNotice("Key saved. Checking it with the provider…");

        const provider = findProvider(target);
        if (!provider) return;
        const check = await verifyKey(provider, key.trim());
        if (target !== choice.providerId) return;
        if (check.ok) {
          setKeyNotice("Key saved and accepted.");
        } else {
          setKeyError(check.message);
          setKeyNotice("Key saved, but not verified.");
        }
      } catch (error) {
        setKeyError(messageOf(error));
      } finally {
        setKeyBusy(false);
      }
    },
    [choice],
  );

  const removeKey = useCallback(async () => {
    if (!choice) return;
    const target = choice.providerId;
    setKeyBusy(true);
    setKeyError(null);
    setKeyNotice(null);
    try {
      await deleteModelKey(target);
      if (target === choice.providerId) {
        setKeyState("missing");
        setKeyNotice("Key removed.");
      }
    } catch (error) {
      setKeyError(messageOf(error));
    } finally {
      setKeyBusy(false);
    }
  }, [choice]);

  const checkKey = useCallback(async () => {
    if (!choice) return;
    const target = choice.providerId;
    const provider = findProvider(target);
    if (!provider) return;
    setKeyBusy(true);
    setKeyError(null);
    setKeyNotice(null);
    try {
      const key = await getModelKey(target);
      if (!key) {
        setKeyState("missing");
        setKeyError(`No key is stored for ${provider.name}.`);
        return;
      }
      const check = await verifyKey(provider, key);
      if (target !== choice.providerId) return;
      if (check.ok) setKeyNotice(`${provider.name} accepted the key.`);
      else setKeyError(check.message);
    } catch (error) {
      setKeyError(messageOf(error));
    } finally {
      setKeyBusy(false);
    }
  }, [choice]);

  const forget = useCallback(() => {
    clearChoice();
    setChoice(null);
  }, []);

  const provider = useMemo(
    () => (choice ? findProvider(choice.providerId) : undefined),
    [choice],
  );
  const models = useMemo(
    () => (choice ? modelsForProvider(choice.providerId) : EMPTY_MODELS),
    [choice],
  );
  const model = useMemo(
    () => models.find((entry) => entry.id === choice?.modelId),
    [models, choice],
  );

  return {
    choice,
    provider,
    model,
    models,
    configured,
    keyState,
    keyBusy,
    keyError,
    keyNotice,
    selectProvider,
    selectModel,
    saveKey,
    removeKey,
    checkKey,
    forget,
  };
}
