import { describe, expect, it } from "vitest";
import { findProvider } from "./catalog";
import { verifyKey } from "./verify";

function stub(response: Response) {
  const calls: { url: string; headers: Record<string, string> }[] = [];
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({
      url: String(input),
      headers: (init?.headers ?? {}) as Record<string, string>,
    });
    return response;
  }) as typeof fetch;
  return { calls, fetchImpl };
}

const openai = findProvider("openai")!;
const anthropic = findProvider("anthropic")!;
const gemini = findProvider("google")!;

describe("verifyKey", () => {
  it("accepts a 200 from an OpenAI-compatible model list", async () => {
    const { calls, fetchImpl } = stub(new Response("{}", { status: 200 }));

    expect(await verifyKey(openai, "sk-x", fetchImpl)).toEqual({ ok: true });
    expect(calls[0].url).toBe("https://api.openai.com/v1/models");
    expect(calls[0].headers.authorization).toBe("Bearer sk-x");
  });

  it("uses the Anthropic header set and its own path", async () => {
    const { calls, fetchImpl } = stub(new Response("{}", { status: 200 }));

    await verifyKey(anthropic, "sk-ant", fetchImpl);
    expect(calls[0].url).toBe("https://api.anthropic.com/v1/models");
    expect(calls[0].headers["x-api-key"]).toBe("sk-ant");
    expect(calls[0].headers["anthropic-version"]).toBe("2023-06-01");
  });

  it("keeps the Gemini key in a header, not the URL", async () => {
    const { calls, fetchImpl } = stub(new Response("{}", { status: 200 }));

    await verifyKey(gemini, "AIza", fetchImpl);
    expect(calls[0].url).toBe(
      "https://generativelanguage.googleapis.com/v1beta/models",
    );
    expect(calls[0].url).not.toContain("AIza");
    expect(calls[0].headers["x-goog-api-key"]).toBe("AIza");
  });

  it("says a rejected key was rejected", async () => {
    const { fetchImpl } = stub(new Response("{}", { status: 401 }));

    const check = await verifyKey(openai, "sk-bad", fetchImpl);
    expect(check.ok).toBe(false);
    if (!check.ok) expect(check.message).toContain("rejected this key");
  });

  it("does not call a rate limit a bad key", async () => {
    const { fetchImpl } = stub(new Response("{}", { status: 429 }));

    const check = await verifyKey(openai, "sk-x", fetchImpl);
    expect(check.ok).toBe(false);
    if (!check.ok) expect(check.message).toContain("rate limiting");
  });

  it("reports a network fault as unreachable, not invalid", async () => {
    const fetchImpl = (async () => {
      throw new Error("getaddrinfo ENOTFOUND");
    }) as typeof fetch;

    const check = await verifyKey(openai, "sk-x", fetchImpl);
    expect(check.ok).toBe(false);
    if (!check.ok) expect(check.message).toContain("Could not reach OpenAI");
  });
});
