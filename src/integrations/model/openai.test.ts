import { describe, expect, it } from "vitest";
import { openAIAdapter } from "./openai";
import type { ModelEvent, ModelRequest, ToolSpec } from "./protocol";
import { ModelError } from "./protocol";

const REQUEST: ModelRequest = {
  model: "gpt-test",
  system: "You are a tutor.",
  messages: [{ role: "user", content: "Explain annuities." }],
  tools: [],
};

function sseResponse(frames: readonly (string | Record<string, unknown>)[]): Response {
  const body = frames
    .map((frame) =>
      typeof frame === "string" ? `data: ${frame}\n\n` : `data: ${JSON.stringify(frame)}\n\n`,
    )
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
  const adapter = openAIAdapter({
    baseUrl: "https://example.test/v1/",
    apiKey: "sk-test",
    fetch: fetchImpl,
  });
  return { adapter, calls };
}

describe("openAIAdapter", () => {
  it("streams text and reports usage and a clean stop", async () => {
    const { adapter } = adapterFor(
      sseResponse([
        { choices: [{ delta: { content: "An annuity " }, finish_reason: null }] },
        { choices: [{ delta: { content: "is a series." }, finish_reason: null }] },
        { choices: [{ delta: {}, finish_reason: "stop" }] },
        { choices: [], usage: { prompt_tokens: 120, completion_tokens: 9 } },
        "[DONE]",
      ]),
    );

    const events = await collect(adapter.stream(REQUEST));

    expect(events).toEqual([
      { type: "text", text: "An annuity " },
      { type: "text", text: "is a series." },
      { type: "usage", usage: { inputTokens: 120, outputTokens: 9 } },
      { type: "done", stop: "end" },
    ]);
  });

  it("sends the system prompt, the tools and the tool transcript in OpenAI shape", async () => {
    const tools: ToolSpec[] = [
      {
        name: "read_page",
        description: "Read a page.",
        parameters: { type: "object", properties: {} },
      },
    ];
    const request: ModelRequest = {
      model: "gpt-test",
      system: "You are a tutor.",
      messages: [
        { role: "user", content: "What is on page 4?" },
        {
          role: "assistant",
          content: "",
          toolCalls: [{ id: "call_1", name: "read_page", args: { page: 4 } }],
        },
        {
          role: "tool",
          callId: "call_1",
          name: "read_page",
          content: "The text of page 4.",
        },
      ],
      tools,
      maxTokens: 800,
    };
    const { adapter, calls } = adapterFor(
      sseResponse([{ choices: [{ delta: { content: "It says so." }, finish_reason: "stop" }] }]),
    );

    await collect(adapter.stream(request));

    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://example.test/v1/chat/completions");
    const headers = calls[0].init.headers as Record<string, string>;
    expect(headers.authorization).toBe("Bearer sk-test");

    const body = JSON.parse(String(calls[0].init.body)) as Record<string, unknown>;
    expect(body.model).toBe("gpt-test");
    expect(body.max_tokens).toBe(800);
    expect(body.stream).toBe(true);
    expect(body.stream_options).toEqual({ include_usage: true });
    expect(body.messages).toEqual([
      { role: "system", content: "You are a tutor." },
      { role: "user", content: "What is on page 4?" },
      {
        role: "assistant",
        content: null,
        tool_calls: [
          {
            id: "call_1",
            type: "function",
            function: { name: "read_page", arguments: '{"page":4}' },
          },
        ],
      },
      { role: "tool", tool_call_id: "call_1", content: "The text of page 4." },
    ]);
    expect(body.tools).toEqual([
      {
        type: "function",
        function: {
          name: "read_page",
          description: "Read a page.",
          parameters: { type: "object", properties: {} },
        },
      },
    ]);
  });

  it("assembles a tool call streamed in fragments", async () => {
    const { adapter } = adapterFor(
      sseResponse([
        {
          choices: [
            {
              delta: {
                tool_calls: [
                  { index: 0, id: "call_9", function: { name: "search_course", arguments: '{"que' } },
                ],
              },
            },
          ],
        },
        {
          choices: [
            {
              delta: {
                tool_calls: [{ index: 0, function: { arguments: 'ry":"194C"}' } }],
              },
            },
          ],
        },
        { choices: [{ delta: {}, finish_reason: "tool_calls" }] },
        "[DONE]",
      ]),
    );

    const events = await collect(adapter.stream(REQUEST));

    expect(events).toEqual([
      {
        type: "tool_call",
        call: {
          id: "call_9",
          name: "search_course",
          args: { query: "194C" },
        },
      },
      { type: "done", stop: "tool_calls" },
    ]);
  });

  it("keeps the calls in the order the provider indexed them", async () => {
    const { adapter } = adapterFor(
      sseResponse([
        {
          choices: [
            {
              delta: {
                tool_calls: [
                  { index: 1, id: "call_b", function: { name: "read_page", arguments: "{}" } },
                  { index: 0, id: "call_a", function: { name: "list_documents", arguments: "{}" } },
                ],
              },
            },
          ],
        },
      ]),
    );

    const events = await collect(adapter.stream(REQUEST));
    const calls = events.flatMap((event) =>
      event.type === "tool_call" ? [event.call.name] : [],
    );
    expect(calls).toEqual(["list_documents", "read_page"]);
  });

  it("marks arguments that were not JSON instead of inventing them", async () => {
    const { adapter } = adapterFor(
      sseResponse([
        {
          choices: [
            {
              delta: {
                tool_calls: [
                  { index: 0, id: "call_2", function: { name: "read_page", arguments: '{"page":' } },
                ],
              },
            },
          ],
        },
      ]),
    );

    const events = await collect(adapter.stream(REQUEST));
    const call = events.find((event) => event.type === "tool_call");
    expect(call).toMatchObject({
      type: "tool_call",
      call: { id: "call_2", name: "read_page", args: {} },
    });
    if (call?.type === "tool_call") {
      expect(call.call.argError).toContain("not valid JSON");
    }
  });

  it("does not mistake a truncated reply for a finished one", async () => {
    const { adapter } = adapterFor(
      sseResponse([{ choices: [{ delta: { content: "A partial" }, finish_reason: "length" }] }]),
    );

    const events = await collect(adapter.stream(REQUEST));
    expect(events[events.length - 1]).toEqual({ type: "done", stop: "length" });
  });

  it("raises the provider's own words and status when the request is refused", async () => {
    const response = new Response(
      JSON.stringify({ error: { message: "Incorrect API key provided" } }),
      { status: 401 },
    );
    const { adapter } = adapterFor(response);

    await expect(collect(adapter.stream(REQUEST))).rejects.toMatchObject({
      name: "ModelError",
      message: "Incorrect API key provided",
      status: 401,
    });
  });

  it("names a rate limit as a rate limit", async () => {
    const response = new Response(
      JSON.stringify({ error: { message: "Please try again in 20s." } }),
      { status: 429 },
    );
    const { adapter } = adapterFor(response);

    await expect(collect(adapter.stream(REQUEST))).rejects.toThrow(
      "Rate limited by the provider. Please try again in 20s.",
    );
  });

  it("fails a stream that carries an error payload", async () => {
    const { adapter } = adapterFor(
      sseResponse([{ error: { message: "context length exceeded" } }]),
    );

    const seen: ModelEvent[] = [];
    const failure = (async () => {
      for await (const event of adapter.stream(REQUEST)) seen.push(event);
    })();

    await expect(failure).rejects.toThrow(ModelError);
    await expect(failure).rejects.toThrow("context length exceeded");
  });
});
