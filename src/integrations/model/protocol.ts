/**
 * The one shape a model request has, and the one shape a streamed reply has.
 *
 * Three providers with three wire formats are translated into this at the
 * adapter boundary. The loop above the adapters, the prompts under it and the
 * screens above both know nothing about which protocol is in play, which is
 * what makes a new provider a config row rather than a new code path.
 *
 * Only what quireth actually sends and reads is modelled. No images, no audio,
 * no reasoning blocks: a lesson is text and the tools read text. A field that
 * exists only so one provider's reply can be stored verbatim would be a field
 * every other provider has to lie about.
 */

export type Protocol = "openai" | "anthropic" | "gemini";

export type Usage = {
  inputTokens: number;
  outputTokens: number;
};

export type ToolSpec = {
  name: string;
  description: string;
  /** JSON Schema for the arguments, as sent to the provider. */
  parameters: Record<string, unknown>;
};

export type ToolCall = {
  /** Provider-issued when it has one; synthesised per turn when it does not. */
  id: string;
  name: string;
  /**
   * Parsed from the wire. A provider that streamed unparseable JSON leaves
   * `{}` here and says so in `argError`, so the loop can hand the model an
   * error result instead of running a tool on invented arguments.
   */
  args: Record<string, unknown>;
  argError?: string;
};

export type UserMessage = {
  role: "user";
  content: string;
};

export type AssistantMessage = {
  role: "assistant";
  content: string;
  /** The calls this assistant turn asked for, in the order they arrived. */
  toolCalls: readonly ToolCall[];
};

export type ToolMessage = {
  role: "tool";
  /** The assistant call this result answers. */
  callId: string;
  name: string;
  content: string;
  isError?: boolean;
};

export type WireMessage = UserMessage | AssistantMessage | ToolMessage;

/** Why the provider stopped generating. Normalised across the three formats. */
export type StopReason = "end" | "tool_calls" | "length" | "filtered";

export type ModelEvent =
  | { type: "text"; text: string }
  | { type: "tool_call"; call: ToolCall }
  /** Provider token accounting, where the provider reports it. */
  | { type: "usage"; usage: Usage }
  | { type: "done"; stop: StopReason };

export type ModelRequest = {
  model: string;
  /** The composed system prompt. Anthropic takes it apart from messages. */
  system: string;
  /** Everything after the system prompt, oldest first. */
  messages: readonly WireMessage[];
  /**
   * An empty list means "answer without tools", which is how the loop asks
   * for a final answer once its tool budget is spent.
   */
  tools: readonly ToolSpec[];
  maxTokens?: number;
  signal?: AbortSignal;
};

export type ModelAdapter = {
  protocol: Protocol;
  /** One request, streamed. Throws `ModelError` on a refused request. */
  stream(request: ModelRequest): AsyncIterable<ModelEvent>;
};

/** A request the provider refused, with what it said, not just the status. */
export class ModelError extends Error {
  readonly status: number | undefined;

  constructor(message: string, status?: number) {
    super(message);
    this.name = "ModelError";
    this.status = status;
  }
}

/**
 * A provider's own explanation is more useful than its status code, and far
 * more useful than a truncated body. Providers disagree about where the text
 * sits, so this looks in both places and falls back to the body itself.
 */
export function providerMessage(body: unknown): string {
  if (typeof body === "string") return body.trim();
  if (typeof body !== "object" || body === null) return "";
  const record = body as Record<string, unknown>;
  const nested = record.error;
  if (typeof nested === "string") return nested.trim();
  if (typeof nested === "object" && nested !== null) {
    const message = (nested as Record<string, unknown>).message;
    if (typeof message === "string") return message.trim();
  }
  const message = record.message;
  return typeof message === "string" ? message.trim() : "";
}

/** JSON when the body is JSON, plain text otherwise. Never throws. */
export function parseBody(text: string): unknown {
  const trimmed = text.trim();
  if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) return trimmed;
  try {
    return JSON.parse(trimmed);
  } catch {
    return trimmed;
  }
}

/** A tool call whose arguments did not parse. */
export function malformedCall(
  id: string,
  name: string,
  raw: string,
  error: unknown,
): ToolCall {
  const detail = error instanceof Error ? error.message : String(error);
  return {
    id,
    name,
    args: {},
    argError: `The arguments for ${name} were not valid JSON (${detail}). Raw: ${raw.slice(0, 500)}`,
  };
}

/** Arguments arrive as a JSON string on some protocols and an object on others. */
export function parseArguments(
  id: string,
  name: string,
  raw: unknown,
): ToolCall {
  if (typeof raw === "object" && raw !== null && !Array.isArray(raw)) {
    return { id, name, args: raw as Record<string, unknown> };
  }
  if (typeof raw !== "string") return { id, name, args: {} };
  if (raw.trim() === "") return { id, name, args: {} };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
      return { id, name, args: parsed as Record<string, unknown> };
    }
    return malformedCall(id, name, raw, "expected a JSON object");
  } catch (error) {
    return malformedCall(id, name, raw, error);
  }
}
