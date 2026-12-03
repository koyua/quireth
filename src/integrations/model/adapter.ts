import type { FetchLike } from "./http";
import { anthropicAdapter } from "./anthropic";
import { geminiAdapter } from "./gemini";
import { openAIAdapter } from "./openai";
import type { ModelAdapter, Protocol } from "./protocol";

/**
 * One place where a catalog row becomes a working adapter.
 *
 * The row owns the protocol, the base URL and the extra headers; the key
 * comes from the keychain at call time. Nothing above this function has to
 * know that three wire formats exist, and adding a provider on one of the
 * three formats needs no code here at all.
 */
export type AdapterOptions = {
  protocol: Protocol;
  /** The provider's documented base, before its endpoint path. */
  baseUrl: string;
  apiKey: string;
  headers?: Record<string, string>;
  /** Injected by tests. */
  fetch?: FetchLike;
};

export function createAdapter(options: AdapterOptions): ModelAdapter {
  const shared = {
    baseUrl: options.baseUrl,
    apiKey: options.apiKey,
    headers: options.headers,
    fetch: options.fetch,
  };

  switch (options.protocol) {
    case "openai":
      return openAIAdapter(shared);
    case "anthropic":
      return anthropicAdapter(shared);
    case "gemini":
      return geminiAdapter(shared);
  }
}
