import { describe, expect, it } from "vitest";
import { runAgentTurn } from "./loop";
import type {
  ModelAdapter,
  ModelEvent,
  ModelRequest,
  ToolCall,
} from "./protocol";
import type { ToolCall as CourseToolCall, ToolResult } from "./tools";

function scripted(responses: readonly (readonly ModelEvent[])[]) {
  const requests: ModelRequest[] = [];
  let index = 0;
  const adapter: ModelAdapter = {
    protocol: "openai",
    async *stream(request: ModelRequest): AsyncGenerator<ModelEvent> {
      requests.push(request);
      const events = responses[index] ?? [{ type: "done", stop: "end" }];
      index += 1;
      for (const event of events) yield event;
    },
  };
  return { adapter, requests };
}

function call(id: string, name: string, args: Record<string, unknown>): ToolCall {
  return { id, name, args };
}

function base(responses: readonly (readonly ModelEvent[])[]) {
  const { adapter, requests } = scripted(responses);
  return { adapter, requests };
}

const NO_TOOLS = { adapter: scripted([]).adapter, model: "m", system: "s", user: "u", courseId: "c" };

describe("runAgentTurn", () => {
  it("returns a plain answer without spending a tool turn", async () => {
    const { adapter, requests } = base([
      [
        { type: "text", text: "An annuity " },
        { type: "text", text: "is a series." },
        { type: "usage", usage: { inputTokens: 30, outputTokens: 6 } },
        { type: "done", stop: "end" },
      ],
    ]);
    const deltas: string[] = [];

    const result = await runAgentTurn({
      ...NO_TOOLS,
      adapter,
      onDelta: (text) => deltas.push(text),
    });

    expect(result.text).toBe("An annuity is a series.");
    expect(result.outcome).toBe("end");
    expect(result.toolTurns).toBe(0);
    expect(result.usage).toEqual({ inputTokens: 30, outputTokens: 6 });
    expect(deltas).toEqual(["An annuity ", "is a series."]);
    expect(requests).toHaveLength(1);
    expect(requests[0].tools).toHaveLength(4);
    expect(result.messages).toEqual([
      { role: "user", content: "u" },
      { role: "assistant", content: "An annuity is a series.", toolCalls: [] },
    ]);
  });

  it("runs the tool a model asked for and asks again with the result", async () => {
    const { adapter, requests } = base([
      [
        { type: "text", text: "Let me look." },
        { type: "tool_call", call: call("c1", "read_page", { docId: "d", page: 4 }) },
        { type: "done", stop: "tool_calls" },
      ],
      [
        { type: "text", text: "Page four says so." },
        { type: "done", stop: "end" },
      ],
    ]);
    const seen: CourseToolCall[] = [];

    const result = await runAgentTurn({
      ...NO_TOOLS,
      adapter,
      execute: async (_courseId, toolCall): Promise<ToolResult> => {
        seen.push(toolCall);
        return { id: toolCall.id, name: toolCall.name, content: "The text of page 4." };
      },
    });

    expect(seen).toEqual([{ id: "c1", name: "read_page", args: { docId: "d", page: 4 } }]);
    expect(result.outcome).toBe("end");
    expect(result.toolTurns).toBe(1);
    expect(result.text).toBe("Let me look.Page four says so.");
    expect(requests).toHaveLength(2);
    expect(requests[1].messages).toEqual([
      { role: "user", content: "u" },
      {
        role: "assistant",
        content: "Let me look.",
        toolCalls: [call("c1", "read_page", { docId: "d", page: 4 })],
      },
      {
        role: "tool",
        callId: "c1",
        name: "read_page",
        content: "The text of page 4.",
        isError: undefined,
      },
    ]);
  });

  it("answers an invented tool with a readable error instead of crashing", async () => {
    const { adapter, requests } = base([
      [{ type: "tool_call", call: call("c1", "run_shell", { cmd: "rm" }) }, { type: "done", stop: "tool_calls" }],
      [{ type: "text", text: "Sorry." }, { type: "done", stop: "end" }],
    ]);

    const result = await runAgentTurn({
      ...NO_TOOLS,
      adapter,
      execute: async () => {
        throw new Error("should not run");
      },
    });

    const toolMessage = requests[1].messages.find((message) => message.role === "tool");
    expect(toolMessage).toMatchObject({ callId: "c1", isError: true });
    if (toolMessage?.role === "tool") {
      expect(toolMessage.content).toContain('There is no tool named "run_shell"');
    }
    expect(result.outcome).toBe("end");
  });

  it("does not run a tool whose arguments did not parse", async () => {
    const { adapter, requests } = base([
      [
        {
          type: "tool_call",
          call: {
            id: "c1",
            name: "read_page",
            args: {},
            argError: "The arguments for read_page were not valid JSON.",
          },
        },
        { type: "done", stop: "tool_calls" },
      ],
      [{ type: "text", text: "Understood." }, { type: "done", stop: "end" }],
    ]);
    let executed = 0;

    await runAgentTurn({
      ...NO_TOOLS,
      adapter,
      execute: async () => {
        executed += 1;
        return { id: "c1", name: "read_page", content: "" };
      },
    });

    expect(executed).toBe(0);
    expect(requests[1].messages.at(-1)).toMatchObject({
      role: "tool",
      isError: true,
      content: "The arguments for read_page were not valid JSON.",
    });
  });

  it("takes the tools away after the last allowed turn and still gets an answer", async () => {
    const { adapter, requests } = base([
      [{ type: "tool_call", call: call("c1", "list_documents", {}) }, { type: "done", stop: "tool_calls" }],
      [{ type: "text", text: "From what I read." }, { type: "done", stop: "end" }],
    ]);

    const result = await runAgentTurn({
      ...NO_TOOLS,
      adapter,
      maxToolTurns: 1,
      execute: async () => ({ id: "c1", name: "list_documents", content: "- doc" }),
    });

    expect(requests).toHaveLength(2);
    expect(requests[1].tools).toEqual([]);
    expect(requests[1].system).toContain("## Tool budget");
    expect(result.outcome).toBe("tool_cap");
    expect(result.text).toBe("From what I read.");
  });

  it("clips tool output at the budget and wraps up on the next request", async () => {
    const { adapter, requests } = base([
      [{ type: "tool_call", call: call("c1", "read_page", { docId: "d", page: 1 }) }, { type: "done", stop: "tool_calls" }],
      [{ type: "text", text: "Enough." }, { type: "done", stop: "end" }],
    ]);

    const result = await runAgentTurn({
      ...NO_TOOLS,
      adapter,
      budgetChars: 20,
      execute: async () => ({ id: "c1", name: "read_page", content: "x".repeat(100) }),
    });

    const toolMessage = requests[1].messages.at(-1);
    expect(toolMessage).toMatchObject({ role: "tool" });
    if (toolMessage?.role === "tool") {
      expect(toolMessage.content.startsWith("x".repeat(20))).toBe(true);
      expect(toolMessage.content).toContain("[tool budget reached]");
    }
    expect(result.outcome).toBe("budget");
    expect(result.toolChars).toBeGreaterThanOrEqual(20);
    expect(requests[1].tools).toEqual([]);
  });

  it("still answers every parallel call when the budget is already gone", async () => {
    const { adapter, requests } = base([
      [
        { type: "tool_call", call: call("c1", "read_page", { docId: "d", page: 1 }) },
        { type: "tool_call", call: call("c2", "read_page", { docId: "d", page: 2 }) },
        { type: "done", stop: "tool_calls" },
      ],
      [{ type: "text", text: "Done." }, { type: "done", stop: "end" }],
    ]);

    await runAgentTurn({
      ...NO_TOOLS,
      adapter,
      budgetChars: 10,
      execute: async () => ({ id: "c1", name: "read_page", content: "y".repeat(50) }),
    });

    const results = requests[1].messages.filter((message) => message.role === "tool");
    expect(results).toHaveLength(2);
    for (const result of results) {
      expect(result.role === "tool" && result.content.length > 0).toBe(true);
    }
  });

  it("stops at a truncated reply instead of asking for tools it cannot use", async () => {
    const { adapter, requests } = base([
      [{ type: "text", text: "A partial" }, { type: "done", stop: "length" }],
    ]);

    const result = await runAgentTurn({ ...NO_TOOLS, adapter });

    expect(result.outcome).toBe("length");
    expect(requests).toHaveLength(1);
  });

  it("stops at a filtered reply and says so", async () => {
    const { adapter } = base([[{ type: "done", stop: "filtered" }]]);

    const result = await runAgentTurn({ ...NO_TOOLS, adapter });

    expect(result.outcome).toBe("filtered");
    expect(result.text).toBe("");
  });

  it("sums usage across every request the turn made", async () => {
    const { adapter } = base([
      [
        { type: "tool_call", call: call("c1", "list_documents", {}) },
        { type: "usage", usage: { inputTokens: 100, outputTokens: 10 } },
        { type: "done", stop: "tool_calls" },
      ],
      [
        { type: "text", text: "Here." },
        { type: "usage", usage: { inputTokens: 150, outputTokens: 8 } },
        { type: "done", stop: "end" },
      ],
    ]);

    const result = await runAgentTurn({
      ...NO_TOOLS,
      adapter,
      execute: async () => ({ id: "c1", name: "list_documents", content: "- doc" }),
    });

    expect(result.usage).toEqual({ inputTokens: 250, outputTokens: 18 });
  });
});
