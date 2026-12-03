import type { FetchLike } from "./http";
import { joinUrl, postJson } from "./http";
import type {
  ModelAdapter,
  ModelEvent,
  ModelRequest,
  StopReason,
  ToolCall,
  ToolMessage,
  ToolSpec,
  WireMessage,
} from "./protocol";
import { ModelError, parseArguments, parseBody, providerMessage } from "./protocol";
import { sseFrames } from "./sse";

export type GeminiAdapterConfig = {
  /** e.g. `https://generativelanguage.googleapis.com/v1beta`; the model path is added. */
  baseUrl: string;
  apiKey: string;
  headers?: Record<string, string>;
  fetch?: FetchLike;
};

const DEFAULT_MAX_TOKENS = 8192;

type GeminiPart = Record<string, unknown>;
type GeminiContent = { role: "user" | "model"; parts: GeminiPart[] };

/**
 * Gemini's schema dialect has no `additionalProperties`. A schema that OpenAI
 * accepts will be rejected here for a field Gemini would only have ignored, so
 * the tool schemas are rewritten once, at the edge.
 */
function geminiSchema(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(geminiSchema);
  if (typeof value !== "object" || value === null) return value;
  const out: Record<string, unknown> = {};
  for (const [key, nested] of Object.entries(value)) {
    if (key === "additionalProperties" || key === "$schema") continue;
    out[key] = geminiSchema(nested);
  }
  return out;
}

function functionResponse(message: ToolMessage): GeminiPart {
  return {
    functionResponse: {
      name: message.name,
      response: message.isError
        ? { error: message.content }
        : { content: message.content },
    },
  };
}

/**
 * Gemini has no tool role and no call ids on results: a result is a
 * `functionResponse` part in a *user* content, matched to the call by name and
 * order. Parallel results go into one content, as the API expects.
 */
function toContents(messages: readonly WireMessage[]): GeminiContent[] {
  const out: GeminiContent[] = [];

  for (const message of messages) {
    if (message.role === "user") {
      out.push({ role: "user", parts: [{ text: message.content }] });
      continue;
    }

    if (message.role === "assistant") {
      const parts: GeminiPart[] = [];
      if (message.content.length > 0) parts.push({ text: message.content });
      for (const call of message.toolCalls) {
        parts.push({ functionCall: { name: call.name, args: call.args } });
      }
      if (parts.length > 0) out.push({ role: "model", parts });
      continue;
    }

    const part = functionResponse(message);
    const last = out[out.length - 1];
    const onlyResponses =
      last?.role === "user" && last.parts.every((existing) => "functionResponse" in existing);
    if (onlyResponses) last.parts.push(part);
    else out.push({ role: "user", parts: [part] });
  }

  return out;
}

function stopReason(reason: string | null, calls: number): StopReason {
  if (reason === "MAX_TOKENS") return "length";
  if (
    reason === "SAFETY" ||
    reason === "RECITATION" ||
    reason === "BLOCKLIST" ||
    reason === "PROHIBITED_CONTENT" ||
    reason === "SPII"
  ) {
    return "filtered";
  }
  return calls > 0 ? "tool_calls" : "end";
}

function declarations(tools: readonly ToolSpec[]): unknown[] {
  return tools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    parameters: geminiSchema(tool.parameters),
  }));
}

/**
 * `generateContent`, streamed.
 *
 * Gemini returns function calls whole, not as argument fragments, so a call is
 * emitted the moment its part arrives. The id it may carry is used when
 * present; otherwise one is minted, because the loop still has to tell two
 * parallel `read_page` results apart.
 */
export function geminiAdapter(config: GeminiAdapterConfig): ModelAdapter {
  const fetchImpl = config.fetch ?? fetch;

  return {
    protocol: "gemini",

    async *stream(request: ModelRequest): AsyncGenerator<ModelEvent> {
      const model = request.model.replace(/^models\//, "");
      const url = `${joinUrl(config.baseUrl, `models/${encodeURIComponent(model)}:streamGenerateContent`)}?alt=sse`;

      const body: Record<string, unknown> = {
        systemInstruction: { parts: [{ text: request.system }] },
        contents: toContents(request.messages),
      };
      if (request.tools.length > 0) {
        body.tools = [{ functionDeclarations: declarations(request.tools) }];
      }
      body.generationConfig = {
        maxOutputTokens: request.maxTokens ?? DEFAULT_MAX_TOKENS,
      };

      const response = await postJson(
        fetchImpl,
        url,
        { "x-goog-api-key": config.apiKey, ...config.headers },
        body,
        request.signal,
      );

      const calls: ToolCall[] = [];
      let finish: string | null = null;
      let blocked: string | null = null;
      let inputTokens = 0;
      let outputTokens = 0;
      let reported = false;
      let minted = 0;

      for await (const frame of sseFrames(response)) {
        const payload = parseBody(frame.data);
        if (typeof payload !== "object" || payload === null) continue;
        const event = payload as Record<string, unknown>;

        if (event.error) {
          throw new ModelError(
            providerMessage(event) || "The provider failed mid-stream.",
            200,
          );
        }

        const usage = event.usageMetadata as Record<string, unknown> | undefined;
        if (usage) {
          if (typeof usage.promptTokenCount === "number") {
            inputTokens = usage.promptTokenCount;
            reported = true;
          }
          if (typeof usage.candidatesTokenCount === "number") {
            outputTokens = usage.candidatesTokenCount;
          }
        }

        const feedback = event.promptFeedback as Record<string, unknown> | undefined;
        if (typeof feedback?.blockReason === "string") blocked = feedback.blockReason;

        const candidates = event.candidates;
        if (!Array.isArray(candidates) || candidates.length === 0) continue;
        const candidate = candidates[0] as Record<string, unknown>;

        if (typeof candidate.finishReason === "string") {
          finish = candidate.finishReason;
        }

        const content = candidate.content as Record<string, unknown> | undefined;
        const parts = content?.parts;
        if (!Array.isArray(parts)) continue;

        for (const raw of parts) {
          if (typeof raw !== "object" || raw === null) continue;
          const part = raw as Record<string, unknown>;

          // Thought summaries are the model thinking aloud, not the lesson.
          if (typeof part.text === "string" && part.text.length > 0) {
            if (part.thought !== true) yield { type: "text", text: part.text };
            continue;
          }

          const call = part.functionCall as Record<string, unknown> | undefined;
          if (!call || typeof call.name !== "string") continue;

          minted += 1;
          const id =
            typeof call.id === "string" && call.id ? call.id : `gemini_${minted}`;
          const parsed = parseArguments(id, call.name, call.args ?? {});
          calls.push(parsed);
          yield { type: "tool_call", call: parsed };
        }
      }

      if (reported) {
        yield { type: "usage", usage: { inputTokens, outputTokens } };
      }
      const stop = blocked ? "filtered" : stopReason(finish, calls.length);
      yield { type: "done", stop };
    },
  };
}
