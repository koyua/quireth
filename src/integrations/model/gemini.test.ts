import { describe, expect, it } from "vitest";
import { geminiAdapter } from "./gemini";
import type { ModelEvent, ModelRequest, ToolSpec } from "./protocol";
import { ModelError } from "./protocol";

const REQUEST: ModelRequest = {
  model: "gemini-test",
  system: "You are a tutor.",
  messages: [{ role: "user", content: "Explain annuities." }],
  tools: [],
};

function sseResponse(frames: readonly Record<string, unknown>[]): Response {
  const body = frames.map((frame) => `data: ${JSON.stringify(frame)}\n\n`).join("");
  return new Response(body, {
    status: 200,
    headers: { "content-type": "text/event-stream" },
  });
}

function capture(response: Response) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), init: init ?? {} });
    return response;
  }) as typeof fetch;
  return { calls, fetchImpl };
}

async function collect(iterable: AsyncIterable<ModelEvent>): Promise<ModelEvent[]> {
  const events: ModelEvent[] = [];
  for await (const event of iterable) events.push(event);
  return events;
}

function adapterFor(response: Response) {
  const { calls, fetchImpl } = capture(response);
  const adapter = geminiAdapter({
    baseUrl: "https://example.test/v1beta/",
    apiKey: "AIza-test",
    fetch: fetchImpl,
  });
  return { adapter, calls };
}

describe("geminiAdapter", () => {
  it("streams text and reports usage and a clean stop", async () => {
    const { adapter } = adapterFor(
      sseResponse([
        { candidates: [{ content: { role: "model", parts: [{ text: "An annuity " }] } }] },
        { candidates: [{ content: { role: "model", parts: [{ text: "is a series." }] } }] },
        {
          candidates: [{ content: { parts: [] }, finishReason: "STOP" }],
          usageMetadata: { promptTokenCount: 64, candidatesTokenCount: 11 },
        },
      ]),
    );

    const events = await collect(adapter.stream(REQUEST));

    expect(events).toEqual([
      { type: "text", text: "An annuity " },
      { type: "text", text: "is a series." },
      { type: "usage", usage: { inputTokens: 64, outputTokens: 11 } },
      { type: "done", stop: "end" },
    ]);
  });

  it("sends the system instruction, the tools and the call transcript in Gemini shape", async () => {
    const tools: ToolSpec[] = [
      {
        name: "read_page",
        description: "Read a page.",
        parameters: {
          type: "object",
          properties: { page: { type: "integer", minimum: 1 } },
          required: ["page"],
          additionalProperties: false,
        },
      },
    ];
    const request: ModelRequest = {
      model: "models/gemini-test",
      system: "You are a tutor.",
      messages: [
        { role: "user", content: "Compare pages 4 and 5." },
        {
          role: "assistant",
          content: "I will read both.",
          toolCalls: [
            { id: "gemini_1", name: "read_page", args: { page: 4 } },
            { id: "gemini_2", name: "read_page", args: { page: 5 } },
          ],
        },
        { role: "tool", callId: "gemini_1", name: "read_page", content: "Page four." },
        { role: "tool", callId: "gemini_2", name: "read_page", content: "Page five." },
      ],
      tools,
      maxTokens: 700,
    };
    const { adapter, calls } = adapterFor(
      sseResponse([{ candidates: [{ finishReason: "STOP" }] }]),
    );

    await collect(adapter.stream(request));

    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe(
      "https://example.test/v1beta/models/gemini-test:streamGenerateContent?alt=sse",
    );
    const headers = calls[0].init.headers as Record<string, string>;
    expect(headers["x-goog-api-key"]).toBe("AIza-test");

    const body = JSON.parse(String(calls[0].init.body)) as Record<string, unknown>;
    expect(body.systemInstruction).toEqual({
      parts: [{ text: "You are a tutor." }],
    });
    expect(body.generationConfig).toEqual({ maxOutputTokens: 700 });
    expect(body.contents).toEqual([
      { role: "user", parts: [{ text: "Compare pages 4 and 5." }] },
      {
        role: "model",
        parts: [
          { text: "I will read both." },
          { functionCall: { name: "read_page", args: { page: 4 } } },
          { functionCall: { name: "read_page", args: { page: 5 } } },
        ],
      },
      {
        role: "user",
        parts: [
          { functionResponse: { name: "read_page", response: { content: "Page four." } } },
          { functionResponse: { name: "read_page", response: { content: "Page five." } } },
        ],
      },
    ]);
    // Gemini's schema dialect has no additionalProperties.
    expect(body.tools).toEqual([
      {
        functionDeclarations: [
          {
            name: "read_page",
            description: "Read a page.",
            parameters: {
              type: "object",
              properties: { page: { type: "integer", minimum: 1 } },
              required: ["page"],
            },
          },
        ],
      },
    ]);
  });

  it("emits a function call with the id the provider gave it", async () => {
    const { adapter } = adapterFor(
      sseResponse([
        {
          candidates: [
            {
              content: {
                role: "model",
                parts: [
                  {
                    functionCall: {
                      id: "call_x",
                      name: "search_course",
                      args: { query: "194C" },
                    },
                  },
                ],
              },
              finishReason: "STOP",
            },
          ],
        },
      ]),
    );

    const events = await collect(adapter.stream(REQUEST));
    expect(events).toEqual([
      {
        type: "tool_call",
        call: { id: "call_x", name: "search_course", args: { query: "194C" } },
      },
      { type: "done", stop: "tool_calls" },
    ]);
  });

  it("mints an id for a call that has none", async () => {
    const { adapter } = adapterFor(
      sseResponse([
        {
          candidates: [
            {
              content: {
                parts: [{ functionCall: { name: "read_page", args: { page: 4 } } }],
              },
              finishReason: "STOP",
            },
          ],
        },
      ]),
    );

    const events = await collect(adapter.stream(REQUEST));
    const call = events.find((event) => event.type === "tool_call");
    expect(call).toMatchObject({
      type: "tool_call",
      call: { id: "gemini_1", name: "read_page", args: { page: 4 } },
    });
  });

  it("does not leak a thought summary into the lesson", async () => {
    const { adapter } = adapterFor(
      sseResponse([
        {
          candidates: [
            {
              content: {
                parts: [
                  { text: "The learner probably knows this.", thought: true },
                  { text: "An annuity is a series." },
                ],
              },
              finishReason: "STOP",
            },
          ],
        },
      ]),
    );

    const events = await collect(adapter.stream(REQUEST));
    const text = events.flatMap((event) =>
      event.type === "text" ? [event.text] : [],
    );
    expect(text).toEqual(["An annuity is a series."]);
  });

  it("marks a truncated reply as length", async () => {
    const { adapter } = adapterFor(
      sseResponse([
        {
          candidates: [
            { content: { parts: [{ text: "A partial" }] }, finishReason: "MAX_TOKENS" },
          ],
        },
      ]),
    );

    const events = await collect(adapter.stream(REQUEST));
    expect(events[events.length - 1]).toEqual({ type: "done", stop: "length" });
  });

  it("reports a blocked prompt as filtered", async () => {
    const { adapter } = adapterFor(
      sseResponse([{ promptFeedback: { blockReason: "SAFETY" } }]),
    );

    const events = await collect(adapter.stream(REQUEST));
    expect(events[events.length - 1]).toEqual({ type: "done", stop: "filtered" });
  });

  it("raises a mid-stream error payload", async () => {
    const { adapter } = adapterFor(
      sseResponse([{ error: { code: 503, message: "The model is overloaded." } }]),
    );

    const failure = collect(adapter.stream(REQUEST));
    await expect(failure).rejects.toThrow(ModelError);
    await expect(failure).rejects.toThrow(
      "The model is overloaded.",
    );
  });
});
