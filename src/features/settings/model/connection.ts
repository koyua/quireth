import { configureModel } from "../../../app/quireth/wiring";

/**
 * pi's provider surface, mirrored for the connection screen.
 *
 * A small, curated subset of the catalog `pi --list-models` reports, kept
 * beside the UI so a fresh install can offer something concrete. It is not a
 * second source of truth: when pi ships new providers or retires model ids,
 * that command wins, and an id listed here that pi no longer knows is
 * rejected by pi rather than by quireth.
 *
 * Credentials never pass through this file. Sign-in tokens and API keys live
 * in pi's own config (`~/.pi/agent/auth.json`); quireth only remembers which
 * provider and model to ask for.
 */

export type ProviderGroup = "sign-in" | "plan-key" | "api-key";

export type ModelOption = {
  id: string;
  name: string;
};

export type Provider = {
  id: string;
  name: string;
  /** What the learner needs on the provider's side before pi can use it. */
  plan: string;
  group: ProviderGroup;
  models: readonly ModelOption[];
};

export type ModelChoice = {
  providerId: string;
  modelId: string;
};

/** Where the chosen provider and model are remembered. */
export const STORAGE_KEY = "quireth.model";

export const PROVIDER_GROUPS: readonly {
  id: ProviderGroup;
  label: string;
  note: string;
}[] = [
  { id: "sign-in", label: "Sign-in plans", note: "Signed in through pi. quireth never sees the account." },
  { id: "plan-key", label: "Plan API keys", note: "A key from the plan, entered in pi." },
  { id: "api-key", label: "API keys", note: "Pay-per-use keys, read by pi from the environment." },
];

type Row = readonly [
  id: string,
  name: string,
  plan: string,
  group: ProviderGroup,
  models: readonly (readonly [id: string, name: string])[],
];

// id · label · what it needs · group · representative models (id · label).
// The tuples keep this table scannable; PROVIDERS is the shaped form below.
const ROWS: readonly Row[] = [
  ["openai", "OpenAI", "ChatGPT Go / Plus / Pro / Business", "sign-in", [
    ["gpt-5.4", "GPT-5.4"], ["gpt-5.4-mini", "GPT-5.4 mini"], ["gpt-5.4-pro", "GPT-5.4 Pro"],
  ]],
  ["openai-codex", "OpenAI Codex", "ChatGPT Plus or Pro", "sign-in", [
    ["gpt-5.6-sol", "GPT-5.6 Sol"], ["gpt-5.6-terra", "GPT-5.6 Terra"], ["gpt-6-sol", "GPT-6 Sol"],
  ]],
  ["github-copilot", "GitHub Copilot", "GitHub Copilot subscription", "sign-in", [
    ["claude-sonnet-5", "Claude Sonnet 5"], ["gpt-5.6-sol", "GPT-5.6 Sol"], ["gemini-3.8-flash", "Gemini 3.8 Flash"],
  ]],
  ["xai", "xAI", "SuperGrok or X Premium", "sign-in", [
    ["grok-4.6", "Grok 4.6"], ["grok-4.7", "Grok 4.7"],
  ]],
  ["meta", "Meta", "Meta Muse", "sign-in", [
    ["muse-spark-1.3", "Muse Spark 1.3"], ["muse-wonder-1.0", "Muse Wonder"],
  ]],
  ["kimi-coding", "Kimi Code", "Kimi Code subscription", "sign-in", [
    ["k3.1-pro", "Kimi K3.1 Pro"], ["kimi-for-coding", "Kimi For Coding"],
  ]],
  ["opencode-go", "OpenCode Go", "OpenCode Go plan key", "plan-key", [
    ["deepseek-v4-pro", "DeepSeek V4 Pro"], ["glm-5.3", "GLM-5.3"], ["kimi-k3.1-pro", "Kimi K3.1 Pro"],
  ]],
  ["zai", "Z.AI", "Z.AI GLM Coding Plan key", "plan-key", [
    ["glm-5.4", "GLM-5.4"], ["glm-5.3", "GLM-5.3"], ["glm-5.3-flash", "GLM-5.3 Flash"],
  ]],
  ["zai-coding-cn", "Z.AI (China)", "Z.AI GLM Coding Plan key", "plan-key", [
    ["glm-5.4", "GLM-5.4"], ["glm-5.3", "GLM-5.3"],
  ]],
  ["qwen-token-plan", "Qwen", "Qwen Token Plan key", "plan-key", [
    ["qwen3.8-max", "Qwen3.8 Max"], ["qwen3.8-flash", "Qwen3.8 Flash"], ["qwen4-max", "Qwen4 Max"],
  ]],
  ["xiaomi-token-plan-ams", "Xiaomi", "MiMo Token Plan key (AMS)", "plan-key", [
    ["mimo-v2.6-pro", "MiMo-V2.6-Pro"], ["mimo-v2.6-flash", "MiMo-V2.6-Flash"],
  ]],
  ["anthropic", "Anthropic", "API key · ANTHROPIC_API_KEY", "api-key", [
    ["claude-sonnet-5", "Claude Sonnet 5"], ["claude-opus-5", "Claude Opus 5"], ["claude-haiku-5-5", "Claude Haiku 5.5"],
  ]],
  ["google", "Google Gemini", "API key · GEMINI_API_KEY", "api-key", [
    ["gemini-3.8-flash", "Gemini 3.8 Flash"], ["gemini-3.1-pro-preview", "Gemini 3.1 Pro Preview"], ["gemini-2.5-pro", "Gemini 2.5 Pro"],
  ]],
  ["openrouter", "OpenRouter", "API key · OPENROUTER_API_KEY", "api-key", [
    ["~anthropic/claude-sonnet-latest", "Claude Sonnet (latest)"], ["~openai/gpt-sol-latest", "GPT Sol (latest)"], ["~google/gemini-pro-latest", "Gemini Pro (latest)"],
  ]],
  ["groq", "Groq", "API key · GROQ_API_KEY", "api-key", [
    ["openai/gpt-oss-120b", "GPT-OSS 120B"], ["openai/gpt-oss-20b", "GPT-OSS 20B"], ["qwen/qwen3.8-27b", "Qwen3.8 27B"],
  ]],
  ["cerebras", "Cerebras", "API key · CEREBRAS_API_KEY", "api-key", [
    ["gpt-oss-120b", "GPT-OSS 120B"], ["qwen-3.8-27b", "Qwen3.8 27B"],
  ]],
  ["deepseek", "DeepSeek", "API key · DEEPSEEK_API_KEY", "api-key", [
    ["deepseek-v4-pro", "DeepSeek V4 Pro"], ["deepseek-flash", "DeepSeek Flash"],
  ]],
];

export const PROVIDERS: readonly Provider[] = ROWS.map(
  ([id, name, plan, group, models]) => ({
    id,
    name,
    plan,
    group,
    models: models.map(([modelId, modelName]) => ({
      id: modelId,
      name: modelName,
    })),
  }),
);

const EMPTY_MODELS: readonly ModelOption[] = [];

export function providersInGroup(group: ProviderGroup): Provider[] {
  return PROVIDERS.filter((provider) => provider.group === group);
}

export function findProvider(id: string): Provider | undefined {
  return PROVIDERS.find((provider) => provider.id === id);
}

export function modelsForProvider(id: string): readonly ModelOption[] {
  return findProvider(id)?.models ?? EMPTY_MODELS;
}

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

/** The id pi's `--model` flag takes: `provider/model`. */
export function piModelId(choice: ModelChoice): string {
  return `${choice.providerId}/${choice.modelId}`;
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

export type ConfigureModel = (next: { modelId: string; workingDir: string }) => void;

/**
 * Writes the choice into the app layer. An empty model id is the honest value
 * when nothing is chosen or pi is unavailable, and puts quireth back into
 * refusing rather than letting a turn start against a model it cannot run.
 */
export function applyChoice(choice: ModelChoice | null, workingDir: string, configure: ConfigureModel): void {
  configure({
    modelId: choice ? piModelId(choice) : "",
    workingDir,
  });
}

/** The one call the hook makes; after it quireth stops refusing. */
export function connectModel(
  choice: ModelChoice | null,
  workingDir: string,
): void {
  applyChoice(choice, workingDir, configureModel);
}
