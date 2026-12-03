import { describe, expect, it } from "vitest";
import { anthropicAdapter } from "./anthropic";
import { runAgentTurn } from "./loop";
import { openAIAdapter } from "./openai";
import type { ToolSpec } from "./protocol";

/**
 * Proof against real providers, not fixtures.
 *
 * The gate skips when no credentials are in the environment, so CI stays
 * hermetic; a release check sets the four variables and runs this file. The
 * base URL and model are configurable for the same reason: a router's model
 * names move, and pinning one would turn a moved model into a false failure.
 */

const KEY = process.env.QUIRETH_LIVE_KEY;
const BASE_URL = process.env.QUIRETH_LIVE_BASE_URL;
const MODEL = process.env.QUIRETH_LIVE_MODEL;

const ANTHROPIC_KEY = process.env.QUIRETH_LIVE_ANTHROPIC_KEY;
const ANTHROPIC_BASE_URL = process.env.QUIRETH_LIVE_ANTHROPIC_BASE_URL;
const ANTHROPIC_MODEL = process.env.QUIRETH_LIVE_ANTHROPIC_MODEL;

const openAILive =
  KEY && BASE_URL && MODEL ? describe : describe.skip;
const anthropicLive =
  ANTHROPIC_KEY && ANTHROPIC_BASE_URL && ANTHROPIC_MODEL
    ? describe
    : describe.skip;

async function textOf(
  stream: AsyncIterable<{ type: string; text?: string }>,
): Promise<string> {
  let text = "";
  for await (const event of stream) {
    if (event.type === "text") text += event.text ?? "";
  }
  return text;
}

openAILive("live OpenAI-compatible endpoint", () => {
  it("streams an answer token by token", async () => {
    const adapter = openAIAdapter({
      baseUrl: BASE_URL!,
      apiKey: KEY!,
    });

    const text = await textOf(
      adapter.stream({
        model: MODEL!,
        system: "Answer in one short sentence.",
        messages: [{ role: "user", content: "What is a fixed deposit, in one sentence?" }],
        tools: [],
        maxTokens: 120,
      }),
    );

    expect(text.trim().length).toBeGreaterThan(0);
  }, 120_000);

  it("runs a real tool round trip", async () => {
    const adapter = openAIAdapter({ baseUrl: BASE_URL!, apiKey: KEY! });
    const tools: ToolSpec[] = [
      {
        name: "list_documents",
        description: "List the documents in this course.",
        parameters: { type: "object", properties: {}, additionalProperties: false },
      },
    ];
    const executed: string[] = [];

    const result = await runAgentTurn({
      adapter,
      model: MODEL!,
      system:
        "You are a tutor. You must call list_documents exactly once before answering.",
      user: "List the documents, then tell me how many there are.",
      courseId: "course-1",
      tools,
      maxToolTurns: 3,
      execute: async (_courseId, call) => {
        executed.push(call.name);
        return {
          id: call.id,
          name: call.name,
          content: "- doc-1 — 12 pages\n- doc-2 — 8 pages",
        };
      },
    });

    expect(executed.length).toBeGreaterThanOrEqual(1);
    expect(result.outcome).toBe("end");
    expect(result.text.trim().length).toBeGreaterThan(0);
  }, 180_000);
});

anthropicLive("live Anthropic Messages endpoint", () => {
  it("streams text and reports usage", async () => {
    const adapter = anthropicAdapter({
      baseUrl: ANTHROPIC_BASE_URL!,
      apiKey: ANTHROPIC_KEY!,
    });

    let text = "";
    let sawUsage = false;
    for await (const event of adapter.stream({
      model: ANTHROPIC_MODEL!,
      system: "Answer in one short sentence.",
      messages: [{ role: "user", content: "What is a fixed deposit, in one sentence?" }],
      tools: [],
      maxTokens: 120,
    })) {
      if (event.type === "text") text += event.text;
      if (event.type === "usage") sawUsage = true;
    }

    expect(text.trim().length).toBeGreaterThan(0);
    expect(sawUsage).toBe(true);
  }, 120_000);
});
