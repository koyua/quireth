import type { FetchLike } from "./http";
import { joinUrl, postJson } from "./http";
import type {
  ModelAdapter,
  ModelEvent,
  ModelRequest,
  StopReason,
  ToolCall,
  WireMessage,
} from "./protocol";
import {
  ModelError,
  parseArguments,
  parseBody,
  providerMessage,
} from "./protocol";
import { sseFrames } from "./sse";

export type OpenAIAdapterConfig = {
  /** Without the trailing `/chat/completions`; e.g. `https://api.openai.com/v1`. */
  baseUrl: string;
  apiKey: string;
  /**
   * Extra headers a compatible endpoint needs. OpenRouter wants a referer to
   * attribute traffic; Azure wants a version query it puts in the base URL.
   */
  headers?: Record<string, string>;
  /** Injected by tests. */
  fetch?: FetchLike;
};

/** OpenAI's tool message drops the tool's name; the id is what links them. */
function openAIMessage(message: WireMessage): Record<string, unknown> {
  switch (message.role) {
    case "user":
      return { role: "user", content: message.content };
    case "assistant":
      if (message.toolCalls.length === 0) {
        return { role: "assistant", content: message.content };
      }
      return {
        role: "assistant",
        // The API distinguishes "said nothing, asked for tools" from "".
        content: message.content.length > 0 ? message.content : null,
        tool_calls: message.toolCalls.map((call) => ({
          id: call.id,
          type: "function",
          function: {
            name: call.name,
            arguments: JSON.stringify(call.args),
          },
        })),
      };
    case "tool":
      return {
        role: "tool",
        tool_call_id: message.callId,
        content: message.content,
      };
  }
}

function stopReason(finish: string | null, calls: number): StopReason {
  if (finish === "length") return "length";
  if (finish === "content_filter") return "filtered";
  if (finish === "tool_calls" || finish === "function_call") return "tool_calls";
  return calls > 0 ? "tool_calls" : "end";
}

type PartialCall = { id: string; name: string; arguments: string };

/** The fragments a streamed function call arrives in, merged by index. */
function mergeCall(
  parts: Map<number, PartialCall>,
  index: number,
  fragment: Record<string, unknown>,
): void {
  const existing = parts.get(index) ?? { id: "", name: "", arguments: "" };
  const fn = fragment.function as Record<string, unknown> | undefined;
  if (typeof fragment.id === "string" && fragment.id) existing.id = fragment.id;
  if (fn) {
    if (typeof fn.name === "string" && fn.name) existing.name = fn.name;
    if (typeof fn.arguments === "string") existing.arguments += fn.arguments;
  }
  parts.set(index, existing);
}

/**
 * `/chat/completions`, which today means OpenAI and most of the field that
 * copied it: OpenRouter, Groq, DeepSeek, Cerebras, Z.ai, xAI. One adapter
 * covers them because one wire format does; a provider that drifts is a row
 * with a different `baseUrl`, not a fourth file.
 */
export function openAIAdapter(config: OpenAIAdapterConfig): ModelAdapter {
  const fetchImpl = config.fetch ?? fetch;
  const url = joinUrl(config.baseUrl, "chat/completions");

  return {
    protocol: "openai",

    async *stream(request: ModelRequest): AsyncGenerator<ModelEvent> {
      const body: Record<string, unknown> = {
        model: request.model,
        messages: [
          { role: "system", content: request.system },
          ...request.messages.map(openAIMessage),
        ],
        stream: true,
        stream_options: { include_usage: true },
      };
      if (request.tools.length > 0) {
        body.tools = request.tools.map((tool) => ({
          type: "function",
          function: {
            name: tool.name,
            description: tool.description,
            parameters: tool.parameters,
          },
        }));
      }
      if (request.maxTokens != null) body.max_tokens = request.maxTokens;

      const response = await postJson(
        fetchImpl,
        url,
        { authorization: `Bearer ${config.apiKey}`, ...config.headers },
        body,
        request.signal,
      );

      const parts = new Map<number, PartialCall>();
      const text: string[] = [];
      let finish: string | null = null;
      let usage: { inputTokens: number; outputTokens: number } | undefined;

      for await (const frame of sseFrames(response)) {
        if (frame.data === "[DONE]") break;

        const payload = parseBody(frame.data);
        if (typeof payload !== "object" || payload === null) continue;
        const event = payload as Record<string, unknown>;

        // OpenRouter reports a mid-stream failure as a 200 with an error body.
        if (event.error) {
          const detail = providerMessage(event);
          throw new ModelError(detail || "The provider failed mid-stream.", 200);
        }

        const reported = event.usage as Record<string, unknown> | undefined;
        if (reported) {
          usage = {
            inputTokens:
              typeof reported.prompt_tokens === "number"
                ? reported.prompt_tokens
                : (usage?.inputTokens ?? 0),
            outputTokens:
              typeof reported.completion_tokens === "number"
                ? reported.completion_tokens
                : (usage?.outputTokens ?? 0),
          };
        }

        const choices = event.choices;
        if (!Array.isArray(choices) || choices.length === 0) continue;
        const choice = choices[0] as Record<string, unknown>;

        if (typeof choice.finish_reason === "string") {
          finish = choice.finish_reason;
        }

        const delta = choice.delta as Record<string, unknown> | undefined;
        if (!delta) continue;

        if (typeof delta.content === "string" && delta.content.length > 0) {
          text.push(delta.content);
          yield { type: "text", text: delta.content };
        }

        if (Array.isArray(delta.tool_calls)) {
          for (const raw of delta.tool_calls) {
            if (typeof raw !== "object" || raw === null) continue;
            const fragment = raw as Record<string, unknown>;
            const index =
              typeof fragment.index === "number" ? fragment.index : 0;
            mergeCall(parts, index, fragment);
          }
        }
      }

      const calls: ToolCall[] = [...parts.entries()]
        .sort(([a], [b]) => a - b)
        .map(([index, part]) =>
          parseArguments(
            part.id || `call_${index}`,
            part.name,
            part.arguments,
          ),
        );

      if (usage) yield { type: "usage", usage };
      for (const call of calls) yield { type: "tool_call", call };
      yield { type: "done", stop: stopReason(finish, calls.length) };
    },
  };
}
