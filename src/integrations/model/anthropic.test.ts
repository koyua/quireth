import { describe, expect, it } from "vitest";
import { anthropicAdapter } from "./anthropic";
import type { ModelEvent, ModelRequest, ToolSpec } from "./protocol";
import { ModelError } from "./protocol";

const REQUEST: ModelRequest = {
  model: "claude-test",
  system: "You are a tutor.",
  messages: [{ role: "user", content: "Explain annuities." }],
  tools: [],
};

function sseResponse(frames: readonly Record<string, unknown>[]): Response {
  const body = frames
    .map((frame) => `event: ${String(frame.type)}\ndata: ${JSON.stringify(frame)}\n\n`)
    .join("");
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
  const adapter = anthropicAdapter({
    baseUrl: "https://example.test/",
    apiKey: "sk-ant-test",
    fetch: fetchImpl,
  });
  return { adapter, calls };
}

describe("anthropicAdapter", () => {
  it("streams text and reports usage and a clean stop", async () => {
    const { adapter } = adapterFor(
      sseResponse([
        {
          type: "message_start",
          message: { usage: { input_tokens: 88, output_tokens: 1 } },
        },
        {
          type: "content_block_delta",
          index: 0,
          delta: { type: "text_delta", text: "An annuity " },
        },
        {
          type: "content_block_delta",
          index: 0,
          delta: { type: "text_delta", text: "is a series." },
        },
        {
          type: "message_delta",
          delta: { stop_reason: "end_turn" },
          usage: { output_tokens: 12 },
        },
        { type: "message_stop" },
      ]),
    );

    const events = await collect(adapter.stream(REQUEST));

    expect(events).toEqual([
      { type: "text", text: "An annuity " },
      { type: "text", text: "is a series." },
      { type: "usage", usage: { inputTokens: 88, outputTokens: 12 } },
      { type: "done", stop: "end" },
    ]);
  });

  it("sends the system prompt apart, and the tool transcript in block shape", async () => {
    const tools: ToolSpec[] = [
      {
        name: "read_page",
        description: "Read a page.",
        parameters: { type: "object", properties: {} },
      },
    ];
    const request: ModelRequest = {
      model: "claude-test",
      system: "You are a tutor.",
      messages: [
        { role: "user", content: "Compare pages 4 and 5." },
        {
          role: "assistant",
          content: "I will read both.",
          toolCalls: [
            { id: "toolu_1", name: "read_page", args: { page: 4 } },
            { id: "toolu_2", name: "read_page", args: { page: 5 } },
          ],
        },
        { role: "tool", callId: "toolu_1", name: "read_page", content: "Page four." },
        { role: "tool", callId: "toolu_2", name: "read_page", content: "Page five." },
      ],
      tools,
      maxTokens: 900,
    };
    const { adapter, calls } = adapterFor(
      sseResponse([
        { type: "message_start", message: { usage: { input_tokens: 10 } } },
        { type: "message_delta", delta: { stop_reason: "end_turn" } },
      ]),
    );

    await collect(adapter.stream(request));

    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://example.test/v1/messages");
    const headers = calls[0].init.headers as Record<string, string>;
    expect(headers["x-api-key"]).toBe("sk-ant-test");
    expect(headers["anthropic-version"]).toBe("2023-06-01");
    expect(headers["anthropic-dangerous-direct-browser-access"]).toBe("true");

    const body = JSON.parse(String(calls[0].init.body)) as Record<string, unknown>;
    expect(body.system).toBe("You are a tutor.");
    expect(body.max_tokens).toBe(900);
    expect(body.stream).toBe(true);
    expect(body.messages).toEqual([
      { role: "user", content: [{ type: "text", text: "Compare pages 4 and 5." }] },
      {
        role: "assistant",
        content: [
          { type: "text", text: "I will read both." },
          { type: "tool_use", id: "toolu_1", name: "read_page", input: { page: 4 } },
          { type: "tool_use", id: "toolu_2", name: "read_page", input: { page: 5 } },
        ],
      },
      {
        role: "user",
        content: [
          { type: "tool_result", tool_use_id: "toolu_1", content: "Page four." },
          { type: "tool_result", tool_use_id: "toolu_2", content: "Page five." },
        ],
      },
    ]);
    expect(body.tools).toEqual([
      {
        name: "read_page",
        description: "Read a page.",
        input_schema: { type: "object", properties: {} },
      },
    ]);
  });

  it("assembles a tool call from input_json_delta fragments", async () => {
    const { adapter } = adapterFor(
      sseResponse([
        { type: "message_start", message: { usage: { input_tokens: 20 } } },
        {
          type: "content_block_start",
          index: 0,
          content_block: { type: "tool_use", id: "toolu_9", name: "search_course" },
        },
        {
          type: "content_block_delta",
          index: 0,
          delta: { type: "input_json_delta", partial_json: '{"que' },
        },
        {
          type: "content_block_delta",
          index: 0,
          delta: { type: "input_json_delta", partial_json: 'ry":"194C"}' },
        },
        { type: "content_block_stop", index: 0 },
        { type: "message_delta", delta: { stop_reason: "tool_use" } },
      ]),
    );

    const events = await collect(adapter.stream(REQUEST));

    expect(events).toEqual([
      { type: "usage", usage: { inputTokens: 20, outputTokens: 0 } },
      {
        type: "tool_call",
        call: { id: "toolu_9", name: "search_course", args: { query: "194C" } },
      },
      { type: "done", stop: "tool_calls" },
    ]);
  });

  it("closes a call the stream forgot to stop", async () => {
    const { adapter } = adapterFor(
      sseResponse([
        {
          type: "content_block_start",
          index: 0,
          content_block: { type: "tool_use", id: "toolu_3", name: "list_documents" },
        },
        {
          type: "content_block_delta",
          index: 0,
          delta: { type: "input_json_delta", partial_json: "{}" },
        },
      ]),
    );

    const events = await collect(adapter.stream(REQUEST));
    expect(events).toContainEqual({
      type: "tool_call",
      call: { id: "toolu_3", name: "list_documents", args: {} },
    });
  });

  it("distinguishes a truncated reply from a finished one", async () => {
    const { adapter } = adapterFor(
      sseResponse([
        {
          type: "content_block_delta",
          index: 0,
          delta: { type: "text_delta", text: "A partial" },
        },
        { type: "message_delta", delta: { stop_reason: "max_tokens" } },
      ]),
    );

    const events = await collect(adapter.stream(REQUEST));
    expect(events[events.length - 1]).toEqual({ type: "done", stop: "length" });
  });

  it("marks a refusal as filtered", async () => {
    const { adapter } = adapterFor(
      sseResponse([{ type: "message_delta", delta: { stop_reason: "refusal" } }]),
    );

    const events = await collect(adapter.stream(REQUEST));
    expect(events[events.length - 1]).toEqual({ type: "done", stop: "filtered" });
  });

  it("raises a mid-stream error event as a ModelError", async () => {
    const { adapter } = adapterFor(
      sseResponse([
        { type: "error", error: { type: "overloaded_error", message: "Overloaded" } },
      ]),
    );

    const failure = collect(adapter.stream(REQUEST));
    await expect(failure).rejects.toThrow(ModelError);
    await expect(failure).rejects.toThrow("Overloaded");
  });

  it("keeps the provider's explanation on a refused request", async () => {
    const response = new Response(
      JSON.stringify({
        type: "error",
        error: { type: "invalid_request_error", message: "max_tokens: too large" },
      }),
      { status: 400 },
    );
    const { adapter } = adapterFor(response);

    await expect(collect(adapter.stream(REQUEST))).rejects.toMatchObject({
      status: 400,
      message: "max_tokens: too large",
    });
  });
});
