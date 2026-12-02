import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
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
  getHarnessAvailabilitySnapshot,
  hasProbedHarnessAvailability,
  isHarnessAvailable,
  probeHarnessAvailability,
  subscribeHarnessAvailability,
} from "../../../integrations/harness/core/availability";

/**
 * Where pi runs from: the app-data directory Tauri owns, so quireth never
 * writes into the learner's documents. Outside the desktop shell there is no
 * app-data dir, and pi's own working directory default is the honest fallback.
 */
export async function resolveWorkingDir(): Promise<string> {
  try {
    const { appDataDir } = await import("@tauri-apps/api/path");
    const dir = await appDataDir();
    return dir.length > 0 ? dir : ".";
  } catch {
    return ".";
  }
}

const PI = "pi" as const;
const EMPTY_MODELS: readonly ModelOption[] = [];

/**
 * Applies the stored choice without mounting any screen, for app start.
 *
 * Safe to call before the panel exists and safe to call twice: the probe
 * deduplicates and `connectModel` is idempotent. A missing pi is applied as
 * "no model" so quireth keeps refusing instead of starting a turn that cannot
 * run.
 */
export async function restoreModelConnection(): Promise<void> {
  const choice = loadChoice();
  const workingDir = await resolveWorkingDir();
  try {
    await probeHarnessAvailability();
  } catch {
    // A failed probe reads as "not available"; nothing else to do.
  }
  connectModel(isHarnessAvailable(PI) ? choice : null, workingDir);
}

export type ModelConnection = {
  choice: ModelChoice | null;
  provider: Provider | undefined;
  model: ModelOption | undefined;
  models: readonly ModelOption[];
  /** What the app layer currently believes, not what this screen intends. */
  configured: boolean;
  available: boolean;
  probed: boolean;
  rechecking: boolean;
  /** Resolved before anything is applied; `null` while it is being read. */
  workingDir: string | null;
  selectProvider: (providerId: string) => void;
  selectModel: (modelId: string) => void;
  forget: () => void;
  recheck: () => void;
};

/**
 * Binds the screen to reality in three directions: pi must exist on this
 * machine, a choice may already be stored on disk, and the app layer has its
 * own idea of whether a model is configured. All three are read from their
 * stores rather than mirrored into state, so the panel cannot claim a
 * connection the app does not have.
 *
 * pi is installed separately from quireth, so availability is probed once on
 * mount (unless something else already probed recently) and can be re-probed
 * after the learner installs it.
 */
export function useModelConnection(): ModelConnection {
  const [choice, setChoice] = useState<ModelChoice | null>(() => loadChoice());
  const [workingDir, setWorkingDir] = useState<string | null>(null);
  const [probed, setProbed] = useState(hasProbedHarnessAvailability);
  const [rechecking, setRechecking] = useState(false);

  // Subscribing is the point: any probe result re-renders this screen. The
  // snapshot is a version counter, so it is not read directly.
  useSyncExternalStore(
    subscribeHarnessAvailability,
    getHarnessAvailabilitySnapshot,
  );
  const configured = useSyncExternalStore(subscribeModel, modelConfigured);
  const available = isHarnessAvailable(PI);

  useEffect(() => {
    let live = true;
    void resolveWorkingDir().then((dir) => {
      if (live) setWorkingDir(dir);
    });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (probed) return;
    let live = true;
    void probeHarnessAvailability()
      .catch(() => undefined)
      .then(() => {
        if (live) setProbed(true);
      });
    return () => {
      live = false;
    };
  }, [probed]);

  // Applying is the only effect with side effects outside React: it either
  // hands the chosen model to the app instance, or hands it "" when pi is
  // missing so quireth keeps refusing instead of starting a turn that cannot
  // run. `modelConfigured()` is read directly to avoid re-running on its own
  // notification.
  useEffect(() => {
    if (workingDir == null) return;
    const next = choice && available ? choice : null;
    if (next) {
      connectModel(next, workingDir);
    } else if (modelConfigured()) {
      connectModel(null, workingDir);
    }
  }, [choice, available, workingDir]);

  const selectProvider = useCallback((providerId: string) => {
    setChoice((current) => chooseProvider(current, providerId));
  }, []);

  const selectModel = useCallback((modelId: string) => {
    setChoice((current) => chooseModel(current, modelId));
  }, []);

  // Persistence is an effect, not part of the updater: StrictMode invokes
  // updaters twice, and a storage write is not a pure calculation.
  useEffect(() => {
    if (choice) saveChoice(choice);
  }, [choice]);

  const forget = useCallback(() => {
    clearChoice();
    setChoice(null);
  }, []);

  const recheck = useCallback(() => {
    setRechecking(true);
    void probeHarnessAvailability({ force: true })
      .catch(() => undefined)
      .then(() => {
        setProbed(true);
        setRechecking(false);
      });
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
    available,
    probed,
    rechecking,
    workingDir,
    selectProvider,
    selectModel,
    forget,
    recheck,
  };
}
