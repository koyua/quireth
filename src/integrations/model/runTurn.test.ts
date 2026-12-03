import { afterEach, describe, expect, it } from "vitest";
import { deleteModelKey, setModelKey } from "./keys";
import { runTurn } from "./runTurn";

const originalFetch = globalThis.fetch;

function sseResponse(frames: readonly (string | Record<string, unknown>)[]): Response {
  const body = frames
    .map((frame) =>
      typeof frame === "string"
        ? `data: ${frame}\n\n`
        : `data: ${JSON.stringify(frame)}\n\n`,
    )
    .join("");
  return new Response(body, {
    status: 200,
    headers: { "content-type": "text/event-stream" },
  });
}

function stubFetch(response: Response) {
  const calls: { url: string; body: Record<string, unknown> }[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({
      url: String(input),
      body: JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>,
    });
    return response;
  }) as typeof fetch;
  return calls;
}

afterEach(async () => {
  globalThis.fetch = originalFetch;
  await deleteModelKey("b-ai");
});

describe("runTurn", () => {
  it("streams through the provider the model id names", async () => {
    await setModelKey("b-ai", "sk-live");
    const calls = stubFetch(
      sseResponse([
        { choices: [{ delta: { content: "An annuity" } }] },
        { choices: [{ delta: { content: " is a series." }, finish_reason: "stop" }] },
        { choices: [], usage: { prompt_tokens: 12, completion_tokens: 5 } },
        "[DONE]",
      ]),
    );

    let streamed = "";
    let finished = "";
    let failure = "";
    const turn = await runTurn({
      system: "You are a tutor.",
      user: "Explain annuities.",
      model: "b-ai/gpt-5.4-mini",
      onDelta: (text) => {
        streamed += text;
      },
      onDone: (text) => {
        finished = text;
      },
      onError: (message) => {
        failure = message;
      },
    });
    await turn.done;

    expect(failure).toBe("");
    expect(streamed).toBe("An annuity is a series.");
    expect(finished).toBe(streamed);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://api.b.ai/v1/chat/completions");
    expect(calls[0].body.model).toBe("gpt-5.4-mini");
    expect(calls[0].body.tools).toBeUndefined();
  });

  it("offers the four reading tools only when a course is open", async () => {
    await setModelKey("b-ai", "sk-live");
    const calls = stubFetch(
      sseResponse([{ choices: [{ delta: { content: "ok" }, finish_reason: "stop" }] }]),
    );

    const turn = await runTurn({
      system: "s",
      user: "u",
      model: "b-ai/gpt-5.4-mini",
      courseId: "course-1",
      onDelta: () => undefined,
      onDone: () => undefined,
      onError: () => undefined,
    });
    await turn.done;

    const tools = calls[0].body.tools as { function: { name: string } }[];
    expect(tools.map((tool) => tool.function.name)).toEqual([
      "list_documents",
      "search_course",
      "read_page",
      "read_section",
    ]);
  });

  it("refuses before the request when the provider has no key", async () => {
    await expect(
      runTurn({
        system: "s",
        user: "u",
        model: "b-ai/gpt-5.4-mini",
        onDelta: () => undefined,
        onDone: () => undefined,
        onError: () => undefined,
      }),
    ).rejects.toThrow("No B.AI API key");
  });

  it("refuses a model id no catalog row can run", async () => {
    await expect(
      runTurn({
        system: "s",
        user: "u",
        model: "nope/model",
        onDelta: () => undefined,
        onDone: () => undefined,
        onError: () => undefined,
      }),
    ).rejects.toThrow("Unknown model");
  });

  it("reports a provider failure through onError rather than throwing", async () => {
    await setModelKey("b-ai", "sk-live");
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ error: { message: "Incorrect API key" } }), {
        status: 401,
      })) as typeof fetch;

    let failure = "";
    const turn = await runTurn({
      system: "s",
      user: "u",
      model: "b-ai/gpt-5.4-mini",
      onDelta: () => undefined,
      onDone: () => undefined,
      onError: (message) => {
        failure = message;
      },
    });
    await turn.done;

    expect(failure).toBe("Incorrect API key");
  });
});
