import { describe, expect, it } from "vitest";
import { composeTurn, HISTORY_BUDGET_CHARS, renderHistory } from "./compose";
import type { Agent, Message, Pedagogy, TurnRequest } from "./types";

const agent: Agent = {
  id: "quireth-agent",
  name: "Prof. Quireth",
  createdAt: 1_000,
};

const pedagogy: Pedagogy = {
  style: "socratic",
  strictness: "strict",
  language: "en",
  examTarget: "Semester 4 finals",
};

const LESSON_CONTRACT = '{"title":"lesson-contract-sentinel"}';
const RUBRIC_BLOCK = "RUBRIC-SENTINEL";

function turn(patch: Partial<TurnRequest> = {}): TurnRequest {
  return {
    agent,
    pedagogy,
    mode: "chat",
    courseName: "Financial Reporting",
    history: [],
    userMessage: "Explain the cost model under Ind AS 16.",
    retrievedContext: "docId doc-1, page 12: the cost model is set out here.",
    lessonContract: LESSON_CONTRACT,
    rubricBlock: RUBRIC_BLOCK,
    ...patch,
  };
}

function conversation(turns: number): Message[] {
  const history: Message[] = [];
  for (let index = 0; index < turns; index += 1) {
    history.push({
      role: "user",
      content: `Question ${index}: ${"q".repeat(100)}`,
    });
    history.push({
      role: "assistant",
      content: `Answer ${index}: ${"a".repeat(100)}`,
    });
  }
  return history;
}

describe("composeTurn", () => {
  it("sends the lesson contract only on a lesson turn", () => {
    const lesson = composeTurn(turn({ mode: "lesson" }));
    expect(lesson.user).toContain(LESSON_CONTRACT);
    expect(lesson.user).not.toContain(RUBRIC_BLOCK);

    const grade = composeTurn(turn({ mode: "grade" }));
    expect(grade.user).toContain(RUBRIC_BLOCK);
    expect(grade.user).not.toContain(LESSON_CONTRACT);

    const chat = composeTurn(turn({ mode: "chat" }));
    expect(chat.user).not.toContain(LESSON_CONTRACT);
    expect(chat.user).not.toContain(RUBRIC_BLOCK);
  });

  it("refuses a lesson turn without a lesson contract", () => {
    expect(() =>
      composeTurn(turn({ mode: "lesson", lessonContract: undefined })),
    ).toThrow(/lesson/i);
  });

  it("refuses a grade turn without a rubric block", () => {
    expect(() =>
      composeTurn(turn({ mode: "grade", rubricBlock: undefined })),
    ).toThrow(/rubric/i);
  });

  it("carries the persona, course, sources and learner's message", () => {
    const composed = composeTurn(
      turn({
        history: [
          { role: "user", content: "Earlier question" },
          { role: "assistant", content: "Earlier answer" },
        ],
      }),
    );
    expect(composed.system).toContain("Prof. Quireth");
    expect(composed.system).toContain("socratic");
    expect(composed.system).toContain("Financial Reporting");
    expect(composed.user).toContain("doc-1, page 12");
    expect(composed.user).toContain("Explain the cost model under Ind AS 16.");
    expect(composed.user).toContain("## Recent conversation");
    expect(composed.user).toContain("Learner: Earlier question");
  });
});

describe("renderHistory", () => {
  it("keeps the newest turns inside the budget and drops the oldest first", () => {
    const history = conversation(60);
    const transcript = renderHistory(history);
    expect(transcript.length).toBeLessThanOrEqual(HISTORY_BUDGET_CHARS);
    expect(transcript).toContain("Question 59:");
    expect(transcript).toContain("Answer 59:");
    expect(transcript).not.toContain("Question 0:");
    expect(transcript.startsWith("Learner:")).toBe(true);

    const composed = composeTurn(turn({ history }));
    expect(composed.user).toContain(transcript);
  });

  it("never starts with an orphaned assistant turn", () => {
    const history: Message[] = [
      { role: "assistant", content: "ORPHANED-REPLY" },
      { role: "user", content: "First question" },
      { role: "assistant", content: "First answer" },
    ];
    const transcript = renderHistory(history);
    expect(transcript).not.toContain("ORPHANED-REPLY");
    expect(transcript).toBe("Learner: First question\nTutor: First answer");
  });

  it("keeps an assistant tool call with the tool result that answers it", () => {
    const history: Message[] = [];
    for (let index = 0; index < 40; index += 1) {
      history.push({
        role: "user",
        content: `Question ${index}: ${"q".repeat(80)}`,
      });
      history.push({
        role: "assistant",
        content: `Looking up note ${index}`,
        toolCallIds: [`call-${index}`],
      });
      history.push({
        role: "tool",
        content: `RESULT-${index}`,
        toolCallId: `call-${index}`,
      });
    }

    const transcript = renderHistory(history);
    expect(transcript.length).toBeLessThanOrEqual(HISTORY_BUDGET_CHARS);
    const lastBlock = transcript.split("\n\n").at(-1) ?? "";
    expect(lastBlock.startsWith("Learner: Question 39:")).toBe(true);
    expect(lastBlock).toContain("Tutor [calls: call-39]: Looking up note 39");
    expect(lastBlock).toContain("Tool result [call: call-39]: RESULT-39");
  });

  it("drops a turn that cannot fit whole rather than cutting it", () => {
    const history: Message[] = [
      { role: "user", content: "A question that fits" },
      { role: "assistant", content: "A short answer" },
      {
        role: "user",
        content: `Oversized: ${"x".repeat(HISTORY_BUDGET_CHARS)}`,
      },
      { role: "assistant", content: "Never reached" },
    ];
    expect(renderHistory(history)).toBe("");
  });
});
