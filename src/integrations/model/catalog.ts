import type { Protocol } from "./protocol";

/**
 * The providers quireth can talk to, in the order the screen shows them.
 *
 * A row is the whole cost of adding a provider: a key URL, a base URL, a
 * protocol and a few model ids. The adapter layer already speaks all three
 * protocols, so a fourth OpenAI-compatible gateway is one entry here and no
 * code anywhere else. A provider that needs a fourth protocol is a fourth
 * adapter and one new `Protocol` value.
 *
 * Model lists are a starting point, not a contract. Providers retire ids
 * without asking; the picker showing a retired one is a request the provider
 * rejects with its own words, which the screens already display.
 */

export type ProviderModel = {
  id: string;
  name: string;
};

export type ProviderGroup = "direct" | "gateway";

export type Provider = {
  id: string;
  name: string;
  /** One line under the name: whose key this is and what it buys. */
  note: string;
  /** Where the learner creates a key. Opened outside the webview. */
  consoleUrl: string;
  protocol: Protocol;
  /** The provider's documented base, before its endpoint path. */
  baseUrl: string;
  models: readonly ProviderModel[];
  group: ProviderGroup;
};

export const PROVIDER_GROUPS: readonly {
  id: ProviderGroup;
  label: string;
  note: string;
}[] = [
  {
    id: "direct",
    label: "Direct providers",
    note: "A key from the provider itself. One account, one bill.",
  },
  {
    id: "gateway",
    label: "Gateways",
    note: "One key that fronts several providers' models.",
  },
];

const models = (
  ...rows: readonly (readonly [id: string, name: string])[]
): ProviderModel[] => rows.map(([id, name]) => ({ id, name }));

export const PROVIDERS: readonly Provider[] = [
  {
    id: "openai",
    name: "OpenAI",
    note: "Pay-per-use API key from platform.openai.com.",
    consoleUrl: "https://platform.openai.com/api-keys",
    protocol: "openai",
    baseUrl: "https://api.openai.com/v1",
    group: "direct",
    models: models(
      ["gpt-5.4", "GPT-5.4"],
      ["gpt-5.4-mini", "GPT-5.4 mini"],
      ["gpt-5.4-pro", "GPT-5.4 Pro"],
    ),
  },
  {
    id: "anthropic",
    name: "Anthropic",
    note: "Pay-per-use API key from console.anthropic.com.",
    consoleUrl: "https://console.anthropic.com/settings/keys",
    protocol: "anthropic",
    baseUrl: "https://api.anthropic.com",
    group: "direct",
    models: models(
      ["claude-sonnet-5", "Claude Sonnet 5"],
      ["claude-opus-5", "Claude Opus 5"],
      ["claude-haiku-5-5", "Claude Haiku 5.5"],
    ),
  },
  {
    id: "google",
    name: "Google Gemini",
    note: "API key from Google AI Studio.",
    consoleUrl: "https://aistudio.google.com/app/apikey",
    protocol: "gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta",
    group: "direct",
    models: models(
      ["gemini-3.8-flash", "Gemini 3.8 Flash"],
      ["gemini-3.1-pro-preview", "Gemini 3.1 Pro Preview"],
      ["gemini-2.5-pro", "Gemini 2.5 Pro"],
    ),
  },
  {
    id: "xai",
    name: "xAI",
    note: "API key from console.x.ai.",
    consoleUrl: "https://console.x.ai",
    protocol: "openai",
    baseUrl: "https://api.x.ai/v1",
    group: "direct",
    models: models(["grok-4.6", "Grok 4.6"], ["grok-4.7", "Grok 4.7"]),
  },
  {
    id: "deepseek",
    name: "DeepSeek",
    note: "API key from platform.deepseek.com.",
    consoleUrl: "https://platform.deepseek.com/api_keys",
    protocol: "openai",
    baseUrl: "https://api.deepseek.com/v1",
    group: "direct",
    models: models(
      ["deepseek-v4-pro", "DeepSeek V4 Pro"],
      ["deepseek-flash", "DeepSeek Flash"],
    ),
  },
  {
    id: "zai",
    name: "Z.AI",
    note: "API key from z.ai. OpenAI-compatible endpoint.",
    consoleUrl: "https://z.ai/manage-apikey/apikey-list",
    protocol: "openai",
    baseUrl: "https://api.z.ai/api/paas/v4",
    group: "direct",
    models: models(
      ["glm-5.4", "GLM-5.4"],
      ["glm-5.3", "GLM-5.3"],
      ["glm-5.3-flash", "GLM-5.3 Flash"],
    ),
  },
  {
    id: "moonshot",
    name: "Moonshot (Kimi)",
    note: "API key from platform.moonshot.ai.",
    consoleUrl: "https://platform.moonshot.ai/console/api-keys",
    protocol: "openai",
    baseUrl: "https://api.moonshot.ai/v1",
    group: "direct",
    models: models(
      ["kimi-k3.1-pro", "Kimi K3.1 Pro"],
      ["kimi-for-coding", "Kimi for Coding"],
    ),
  },
  {
    id: "qwen",
    name: "Qwen",
    note: "API key from Alibaba Cloud Model Studio.",
    consoleUrl: "https://bailian.console.alibabacloud.com",
    protocol: "openai",
    baseUrl: "https://dashscope-intl.aliyuncs.com/compatible-mode/v1",
    group: "direct",
    models: models(
      ["qwen3.8-max", "Qwen3.8 Max"],
      ["qwen3.8-flash", "Qwen3.8 Flash"],
      ["qwen4-max", "Qwen4 Max"],
    ),
  },
  {
    id: "mistral",
    name: "Mistral",
    note: "API key from console.mistral.ai.",
    consoleUrl: "https://console.mistral.ai/api-keys",
    protocol: "openai",
    baseUrl: "https://api.mistral.ai/v1",
    group: "direct",
    models: models(
      ["mistral-large-latest", "Mistral Large"],
      ["mistral-small-latest", "Mistral Small"],
    ),
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    note: "One key, many providers' models.",
    consoleUrl: "https://openrouter.ai/keys",
    protocol: "openai",
    baseUrl: "https://openrouter.ai/api/v1",
    group: "gateway",
    models: models(
      ["anthropic/claude-sonnet-latest", "Claude Sonnet (latest)"],
      ["openai/gpt-sol-latest", "GPT Sol (latest)"],
      ["google/gemini-pro-latest", "Gemini Pro (latest)"],
    ),
  },
  {
    id: "groq",
    name: "Groq",
    note: "Fast hosted inference, OpenAI-compatible.",
    consoleUrl: "https://console.groq.com/keys",
    protocol: "openai",
    baseUrl: "https://api.groq.com/openai/v1",
    group: "gateway",
    models: models(
      ["openai/gpt-oss-120b", "GPT-OSS 120B"],
      ["openai/gpt-oss-20b", "GPT-OSS 20B"],
      ["qwen/qwen3.8-27b", "Qwen3.8 27B"],
    ),
  },
  {
    id: "cerebras",
    name: "Cerebras",
    note: "Fast hosted inference, OpenAI-compatible.",
    consoleUrl: "https://cloud.cerebras.ai",
    protocol: "openai",
    baseUrl: "https://api.cerebras.ai/v1",
    group: "gateway",
    models: models(
      ["gpt-oss-120b", "GPT-OSS 120B"],
      ["qwen-3.8-27b", "Qwen3.8 27B"],
    ),
  },
  {
    id: "b-ai",
    name: "B.AI",
    note: "A gateway with OpenAI and Anthropic endpoints.",
    consoleUrl: "https://b.ai",
    protocol: "openai",
    baseUrl: "https://api.b.ai/v1",
    group: "gateway",
    models: models(
      ["gpt-5.4-mini", "GPT-5.4 mini"],
      ["claude-sonnet-5.5", "Claude Sonnet 5.5"],
      ["gemini-3.8-flash", "Gemini 3.8 Flash"],
      ["deepseek-v4.1-flash", "DeepSeek V4.1 Flash"],
    ),
  },
];

const EMPTY_MODELS: readonly ProviderModel[] = [];

export function providersInGroup(group: ProviderGroup): Provider[] {
  return PROVIDERS.filter((provider) => provider.group === group);
}

export function findProvider(id: string): Provider | undefined {
  return PROVIDERS.find((provider) => provider.id === id);
}

export function modelsForProvider(id: string): readonly ProviderModel[] {
  return findProvider(id)?.models ?? EMPTY_MODELS;
}

export function providerModel(
  providerId: string,
  modelId: string,
): ProviderModel | undefined {
  return modelsForProvider(providerId).find((model) => model.id === modelId);
}

/** The id the app stores and splits: `provider/model`. */
export function modelIdFor(providerId: string, modelId: string): string {
  return `${providerId}/${modelId}`;
}

/**
 * Model ids themselves may contain slashes (`openrouter/anthropic/claude`),
 * so only the first slash separates the provider from the model.
 */
export function resolveModelId(
  value: string,
): { provider: Provider; modelId: string } | null {
  const slash = value.indexOf("/");
  if (slash <= 0 || slash === value.length - 1) return null;
  const provider = findProvider(value.slice(0, slash));
  if (!provider) return null;
  return { provider, modelId: value.slice(slash + 1) };
}
