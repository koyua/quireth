import { ModelError, parseBody, providerMessage } from "./protocol";

export type FetchLike = typeof fetch;

/**
 * POST JSON and refuse clearly.
 *
 * A 429 is the one status worth naming in the message itself: it is the
 * failure a learner meets most often, and "rate limited" is actionable where
 * "request failed" is not. Everything else keeps the provider's own words,
 * because a model refusing a schema says more in its error field than any
 * sentence this file could invent.
 */
export async function postJson(
  fetchImpl: FetchLike,
  url: string,
  headers: Record<string, string>,
  body: unknown,
  signal?: AbortSignal,
): Promise<Response> {
  const response = await fetchImpl(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal,
  });

  if (response.ok) return response;

  let detail = "";
  try {
    detail = providerMessage(parseBody(await response.text()));
  } catch {
    // The body is gone or was never readable; the status still says something.
  }

  const limit = response.status === 429 ? "Rate limited by the provider." : "";
  const message = [limit, detail].filter(Boolean).join(" ") ||
    `The provider refused the request (HTTP ${response.status}).`;
  throw new ModelError(message, response.status);
}

/** Join a base URL and a path without doubling or dropping the slash. */
export function joinUrl(baseUrl: string, path: string): string {
  return `${baseUrl.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
}
