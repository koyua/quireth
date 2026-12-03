import type {
  ModelAdapter,
  StopReason,
  ToolCall,
  ToolSpec,
  Usage,
  WireMessage,
} from "./protocol";
import {
  TOOL_SPECS,
  isToolName,
  runTool,
  type ToolCall as CourseToolCall,
  type ToolResult,
} from "./tools";

/**
 * The tool loop: ask, read, ask again, stop.
 *
 * A turn is at most `maxToolTurns` rounds of tool calls and `budgetChars` of
 * tool output. Both caps end the same way — one final request with the tools
 * taken away and an instruction to answer from what has already been read —
 * because a turn that dies mid-sentence is worse than a shorter lesson. When
 * the cap is hit the model still answers; it just cannot read any more.
 *
 * The caps exist because this loop is the only place quireth spends the
 * learner's money, and the only place a model could otherwise circle a
 * document forever. Every result is read-only, so the cost is tokens, not
 * damage.
 */

export const MAX_TOOL_TURNS = 8;
export const TOOL_BUDGET_CHARS = 40_000;

/** Appended to the system prompt for the final, tool-less request. */
const WRAP_UP = [
  "## Tool budget",
  "You have used every tool turn for this answer. Reply now, using only what you have already read this turn, and cite the documents and pages those results named. Do not ask for another tool; one is not available.",
].join("\n");

export type TurnOutcome = "end" | "length" | "filtered" | "tool_cap" | "budget";

export type AgentTurnInput = {
  adapter: ModelAdapter;
  model: string;
  /** Compiled by the agent feature; already contains persona and contracts. */
  system: string;
  user: string;
  /** The course every tool reads from. */
  courseId: string;
  /** Called for each streamed piece of the answer, in order. */
  onDelta?: (text: string) => void;
  signal?: AbortSignal;
  maxTokens?: number;
  /** Defaults to the four reading tools and nothing else. */
  tools?: readonly ToolSpec[];
  /** Injected by tests; defaults to the real course tools. */
  execute?: (courseId: string, call: CourseToolCall) => Promise<ToolResult>;
  maxToolTurns?: number;
  budgetChars?: number;
};

export type AgentTurnResult = {
  /** Everything the model said, across every round of the loop. */
  text: string;
  /** The whole conversation, tool calls and results included. */
  messages: readonly WireMessage[];
  /** Summed over the requests this turn made. */
  usage: Usage;
  toolTurns: number;
  toolChars: number;
  /** Why the turn ended. `tool_cap`/`budget` still carry a final answer. */
  outcome: TurnOutcome;
};

function errorResult(call: ToolCall, content: string): ToolResult {
  return { id: call.id, name: call.name, content, isError: true };
}

/**
 * Every assistant call owes a result, even one the budget cannot pay for: a
 * transcript with an unanswered call is rejected by two of the three
 * protocols. So the cap clips a result rather than dropping it.
 */
function clipToBudget(content: string, remaining: number): string {
  if (content.length <= remaining) return content;
  if (remaining <= 0) return "The tool budget was already spent; this result was not read.";
  return `${content.slice(0, remaining)}\n…[tool budget reached]`;
}

export async function runAgentTurn(
  input: AgentTurnInput,
): Promise<AgentTurnResult> {
  const tools = input.tools ?? TOOL_SPECS;
  const execute = input.execute ?? runTool;
  const maxToolTurns = input.maxToolTurns ?? MAX_TOOL_TURNS;
  const budget = input.budgetChars ?? TOOL_BUDGET_CHARS;

  const messages: WireMessage[] = [{ role: "user", content: input.user }];
  let text = "";
  const usage: Usage = { inputTokens: 0, outputTokens: 0 };
  let toolTurns = 0;
  let toolChars = 0;
  let outcome: TurnOutcome = "end";
  /** The next request is the last one: no tools, answer from what is read. */
  let wrappingUp = false;

  while (true) {
    const offered = wrappingUp ? [] : tools;
    const system = wrappingUp ? `${input.system}\n\n${WRAP_UP}` : input.system;

    let spoken = "";
    const calls: ToolCall[] = [];
    let stop: StopReason = "end";

    const stream = input.adapter.stream({
      model: input.model,
      system,
      // A snapshot: the next round appends to the live transcript, and a
      // request that is still being serialized must not grow underneath it.
      messages: [...messages],
      tools: offered,
      maxTokens: input.maxTokens,
      signal: input.signal,
    });

    for await (const event of stream) {
      if (event.type === "text") {
        spoken += event.text;
        text += event.text;
        input.onDelta?.(event.text);
      } else if (event.type === "tool_call") {
        calls.push(event.call);
      } else if (event.type === "usage") {
        usage.inputTokens += event.usage.inputTokens;
        usage.outputTokens += event.usage.outputTokens;
      } else {
        stop = event.stop;
      }
    }

    if (spoken.length > 0 || calls.length > 0) {
      messages.push({ role: "assistant", content: spoken, toolCalls: calls });
    }

    if (wrappingUp) break;
    if (stop === "length") {
      outcome = "length";
      break;
    }
    if (stop === "filtered") {
      outcome = "filtered";
      break;
    }
    if (calls.length === 0) {
      outcome = "end";
      break;
    }

    toolTurns += 1;

    for (const call of calls) {
      let result: ToolResult;
      if (call.argError) {
        result = errorResult(call, call.argError);
      } else if (!isToolName(call.name)) {
        result = errorResult(
          call,
          `There is no tool named "${call.name}". The tools are: ${TOOL_SPECS.map(
            (tool) => tool.name,
          ).join(", ")}.`,
        );
      } else {
        result = await execute(input.courseId, {
          id: call.id,
          name: call.name,
          args: call.args,
        });
      }

      const content = clipToBudget(result.content, budget - toolChars);
      toolChars += content.length;
      messages.push({
        role: "tool",
        callId: call.id,
        name: call.name,
        content,
        isError: result.isError,
      });
    }

    if (toolTurns >= maxToolTurns) {
      outcome = "tool_cap";
      wrappingUp = true;
    } else if (toolChars >= budget) {
      outcome = "budget";
      wrappingUp = true;
    }
  }

  return { text, messages, usage, toolTurns, toolChars, outcome };
}
