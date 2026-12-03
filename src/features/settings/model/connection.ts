import { configureModel } from "../../../app/quireth/wiring";
import {
  PROVIDER_GROUPS,
  PROVIDERS,
  findProvider,
  modelsForProvider,
  modelIdFor,
  providersInGroup,
  type Provider,
  type ProviderGroup,
  type ProviderModel,
} from "../../../integrations/model/catalog";

/**
 * The learner's provider and model choice, and where it is remembered.
 *
 * This module is the settings screen's model of the catalog. The catalog
 * itself lives with the adapters, because a provider row is what the request
 * layer needs; this file adds only the parts a screen needs — a choice, a
 * storage key, and the hand-off to the app layer.
 *
 * A key is not part of the choice. Keys are per provider and live in the OS
 * keychain (`integrations/model/keys.ts`), so switching models within a
 * provider does not ask for the key again.
 */

export type ModelOption = ProviderModel;
export type { Provider, ProviderGroup };
export { PROVIDER_GROUPS, PROVIDERS, findProvider, modelsForProvider, providersInGroup };

export type ModelChoice = {
  providerId: string;
  modelId: string;
};

/** Where the chosen provider and model are remembered. */
export const STORAGE_KEY = "quireth.model";

/**
 * A provider is the unit of choice: picking one lands on its first model, and
 * re-picking the current provider keeps the model already chosen.
 */
export function chooseProvider(
  current: ModelChoice | null,
  providerId: string,
): ModelChoice | null {
  const provider = findProvider(providerId);
  if (!provider || provider.models.length === 0) return current;
  const kept = current?.providerId === providerId ? current.modelId : "";
  const known = provider.models.some((model) => model.id === kept);
  return { providerId, modelId: known ? kept : provider.models[0].id };
}

export function chooseModel(
  current: ModelChoice | null,
  modelId: string,
): ModelChoice | null {
  if (!current) return null;
  const known = modelsForProvider(current.providerId).some(
    (model) => model.id === modelId,
  );
  return known ? { providerId: current.providerId, modelId } : current;
}

/** The id the app layer and the adapter factory split: `provider/model`. */
export function choiceModelId(choice: ModelChoice): string {
  return modelIdFor(choice.providerId, choice.modelId);
}

type ReadableStorage = Pick<Storage, "getItem">;
type WritableStorage = Pick<Storage, "setItem" | "removeItem">;

function browserStorage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

function parseChoice(value: unknown): ModelChoice | null {
  if (typeof value !== "object" || value == null) return null;
  const { providerId, modelId } = value as Record<string, unknown>;
  if (typeof providerId !== "string" || typeof modelId !== "string") {
    return null;
  }
  const known = modelsForProvider(providerId).some(
    (model) => model.id === modelId,
  );
  return known ? { providerId, modelId } : null;
}

export function loadChoice(
  storage: ReadableStorage | null = browserStorage(),
): ModelChoice | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    return raw ? parseChoice(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function saveChoice(
  choice: ModelChoice,
  storage: WritableStorage | null = browserStorage(),
): void {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(choice));
  } catch {
    // Storage can be unavailable or full; the choice still holds this session.
  }
}

export function clearChoice(
  storage: WritableStorage | null = browserStorage(),
): void {
  try {
    storage?.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to recover.
  }
}

export type ConfigureModel = (next: { modelId: string }) => void;

/**
 * Writes the choice into the app layer. An empty model id is the honest value
 * when nothing is chosen or no key is stored, and puts quireth back into
 * refusing rather than letting a turn start against a model it cannot run.
 */
export function applyChoice(
  choice: ModelChoice | null,
  configure: ConfigureModel,
): void {
  configure({ modelId: choice ? choiceModelId(choice) : "" });
}

/** The one call the screens make; after it quireth stops refusing. */
export function connectModel(choice: ModelChoice | null): void {
  applyChoice(choice, configureModel);
}
