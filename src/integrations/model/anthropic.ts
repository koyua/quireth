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
import { ModelError, parseArguments, parseBody, providerMessage } from "./protocol";
import { sseFrames } from "./sse";

export type AnthropicAdapterConfig = {
  /** The API origin, e.g. `https://api.anthropic.com`; `/v1/messages` is added. */
  baseUrl: string;
  apiKey: string;
  headers?: Record<string, string>;
  fetch?: FetchLike;
};

const API_VERSION = "2023-06-01";

/** Claude needs a token ceiling; this is one lesson's worth, not one turn's. */
const DEFAULT_MAX_TOKENS = 4096;

type ContentBlock = Record<string, unknown>;
type AnthropicMessage = { role: "user" | "assistant"; content: ContentBlock[] };

/**
 * Anthropic has no `tool` role: a result is a `tool_result` block inside the
 * *user* message that follows the assistant's `tool_use`. Parallel calls must
 * land in one message, and a run of consecutive results is exactly that.
 */
function toMessages(messages: readonly WireMessage[]): AnthropicMessage[] {
  const out: AnthropicMessage[] = [];

  for (const message of messages) {
    if (message.role === "user") {
      out.push({ role: "user", content: [{ type: "text", text: message.content }] });
      continue;
    }

    if (message.role === "assistant") {
      const blocks: ContentBlock[] = [];
      if (message.content.length > 0) {
        blocks.push({ type: "text", text: message.content });
      }
      for (const call of message.toolCalls) {
        blocks.push({
          type: "tool_use",
          id: call.id,
          name: call.name,
          input: call.args,
        });
      }
      // An assistant turn with neither text nor calls is not a legal message.
      if (blocks.length > 0) out.push({ role: "assistant", content: blocks });
      continue;
    }

    const block: ContentBlock = {
      type: "tool_result",
      tool_use_id: message.callId,
      content: message.content,
    };
    if (message.isError) block.is_error = true;

    const last = out[out.length - 1];
    const onlyResults =
      last?.role === "user" &&
      last.content.every((existing) => existing.type === "tool_result");
    if (onlyResults) last.content.push(block);
    else out.push({ role: "user", content: [block] });
  }

  return out;
}

function stopReason(reason: string | null, calls: number): StopReason {
  if (reason === "max_tokens") return "length";
  if (reason === "refusal") return "filtered";
  if (reason === "tool_use") return "tool_calls";
  return calls > 0 ? "tool_calls" : "end";
}

type OpenCall = { id: string; name: string; json: string };

/**
 * `/v1/messages`.
 *
 * Claude streams a tool call as a start block carrying the id and name, then
 * `input_json_delta` fragments of the arguments, then a stop. The arguments
 * are therefore only knowable at the end of the block, which is why the
 * adapter emits complete calls rather than call deltas.
 */
export function anthropicAdapter(config: AnthropicAdapterConfig): ModelAdapter {
  const fetchImpl = config.fetch ?? fetch;
  const url = joinUrl(config.baseUrl, "v1/messages");

  return {
    protocol: "anthropic",

    async *stream(request: ModelRequest): AsyncGenerator<ModelEvent> {
      const body: Record<string, unknown> = {
        model: request.model,
        max_tokens: request.maxTokens ?? DEFAULT_MAX_TOKENS,
        system: request.system,
        messages: toMessages(request.messages),
        stream: true,
      };
      if (request.tools.length > 0) {
        body.tools = request.tools.map((tool) => ({
          name: tool.name,
          description: tool.description,
          input_schema: tool.parameters,
        }));
      }

      const response = await postJson(
        fetchImpl,
        url,
        {
          "x-api-key": config.apiKey,
          "anthropic-version": API_VERSION,
          // Without this Anthropic refuses a request from a webview.
          "anthropic-dangerous-direct-browser-access": "true",
          ...config.headers,
        },
        body,
        request.signal,
      );

      const open = new Map<number, OpenCall>();
      const completed = new Map<number, ToolCall>();
      let finish: string | null = null;
      let inputTokens = 0;
      let outputTokens = 0;
      let reported = false;

      const close = (index: number) => {
        const call = open.get(index);
        if (!call) return;
        open.delete(index);
        completed.set(index, parseArguments(call.id, call.name, call.json));
      };

      for await (const frame of sseFrames(response)) {
        const payload = parseBody(frame.data);
        if (typeof payload !== "object" || payload === null) continue;
        const event = payload as Record<string, unknown>;
        const type = event.type;

        if (type === "message_start") {
          const message = event.message as Record<string, unknown> | undefined;
          const usage = message?.usage as Record<string, unknown> | undefined;
          if (typeof usage?.input_tokens === "number") {
            inputTokens = usage.input_tokens;
            reported = true;
          }
          if (typeof usage?.output_tokens === "number") {
            outputTokens = usage.output_tokens;
          }
          continue;
        }

        if (type === "content_block_start") {
          const index = typeof event.index === "number" ? event.index : 0;
          const block = event.content_block as Record<string, unknown> | undefined;
          if (block?.type === "tool_use") {
            open.set(index, {
              id: typeof block.id === "string" ? block.id : `tool_${index}`,
              name: typeof block.name === "string" ? block.name : "",
              json: "",
            });
          }
          continue;
        }

        if (type === "content_block_delta") {
          const index = typeof event.index === "number" ? event.index : 0;
          const delta = event.delta as Record<string, unknown> | undefined;
          if (delta?.type === "text_delta" && typeof delta.text === "string") {
            if (delta.text.length > 0) yield { type: "text", text: delta.text };
          } else if (
            delta?.type === "input_json_delta" &&
            typeof delta.partial_json === "string"
          ) {
            const call = open.get(index);
            if (call) call.json += delta.partial_json;
          }
          continue;
        }

        if (type === "content_block_stop") {
          close(typeof event.index === "number" ? event.index : 0);
          continue;
        }

        if (type === "message_delta") {
          const delta = event.delta as Record<string, unknown> | undefined;
          if (typeof delta?.stop_reason === "string") finish = delta.stop_reason;
          const usage = event.usage as Record<string, unknown> | undefined;
          if (typeof usage?.output_tokens === "number") {
            outputTokens = usage.output_tokens;
            reported = true;
          }
          continue;
        }

        if (type === "error") {
          throw new ModelError(
            providerMessage(event) || "The provider failed mid-stream.",
            200,
          );
        }
      }

      // A stream can end without the closing block event; nothing is lost.
      for (const index of [...open.keys()].sort((a, b) => a - b)) close(index);

      if (reported) {
        yield { type: "usage", usage: { inputTokens, outputTokens } };
      }
      const calls = [...completed.entries()]
        .sort(([a], [b]) => a - b)
        .map(([, call]) => call);
      for (const call of calls) yield { type: "tool_call", call };
      yield { type: "done", stop: stopReason(finish, calls.length) };
    },
  };
}
