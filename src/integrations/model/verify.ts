import type { FetchLike } from "./http";
import { joinUrl } from "./http";
import type { Provider } from "./catalog";
import { parseBody, providerMessage } from "./protocol";

/**
 * Does this key work at this provider?
 *
 * A `GET` of the provider's own model list: the cheapest request that proves
 * both halves — the key is accepted, and the base URL is the one the models
 * live behind. It costs a handful of tokens' worth of nothing and no
 * completion, which matters when the learner is on a metered key and has not
 * asked for a lesson yet.
 *
 * A rate limit is not a bad key, so it is reported as what it is. A missing
 * network is not a bad key either.
 */

export type KeyCheck = { ok: true } | { ok: false; message: string };

function modelsUrl(provider: Provider): string {
  switch (provider.protocol) {
    case "anthropic":
      return joinUrl(provider.baseUrl, "v1/models");
    case "gemini":
      // Gemini's key travels in a header so it does not end up in a log line.
      return joinUrl(provider.baseUrl, "models");
    case "openai":
      return joinUrl(provider.baseUrl, "models");
  }
}

function headers(provider: Provider, key: string): Record<string, string> {
  switch (provider.protocol) {
    case "anthropic":
      return {
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      };
    case "gemini":
      return { "x-goog-api-key": key };
    case "openai":
      return { authorization: `Bearer ${key}` };
  }
}

export async function verifyKey(
  provider: Provider,
  key: string,
  fetchImpl: FetchLike = fetch,
  signal?: AbortSignal,
): Promise<KeyCheck> {
  let response: Response;
  try {
    response = await fetchImpl(modelsUrl(provider), {
      headers: headers(provider, key),
      signal,
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return { ok: false, message: `Could not reach ${provider.name}: ${detail}` };
  }

  if (response.ok) return { ok: true };

  if (response.status === 401 || response.status === 403) {
    return {
      ok: false,
      message: `${provider.name} rejected this key. Check it was copied whole and has not been revoked.`,
    };
  }

  if (response.status === 429) {
    return {
      ok: false,
      message: `${provider.name} is rate limiting this key. The key itself may still be fine.`,
    };
  }

  let detail = "";
  try {
    detail = providerMessage(parseBody(await response.text()));
  } catch {
    // The status is all there is.
  }
  return {
    ok: false,
    message:
      detail || `${provider.name} refused the check (HTTP ${response.status}).`,
  };
}
