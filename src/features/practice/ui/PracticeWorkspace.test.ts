// @vitest-environment happy-dom
import { act, createElement, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import {
  beforeAll,
  beforeEach,
  afterEach,
  describe,
  expect,
  it,
} from "vitest";
import { getAttempts, getCards, open, type PracticeDb } from "../model/store";
import { installFakeIndexedDb } from "../model/testing/fakeIdb";
import type { GradeResult, Question } from "../model/types";
import { PracticeWorkspace } from "./PracticeWorkspace";
import type { GradeAnswer } from "./usePractice";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

const cleanups: (() => Promise<void>)[] = [];

async function render(element: ReactElement) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(element);
  });
  cleanups.push(async () => {
    await act(async () => root.unmount());
    container.remove();
  });
  return container;
}

async function waitFor(check: () => boolean, label: string) {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    if (check()) return;
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
  throw new Error(`Timed out waiting for ${label}.`);
}

function click(element: Element | null) {
  if (!element) throw new Error("Expected an element to click.");
  element.dispatchEvent(new MouseEvent("click", { bubbles: true }));
}

async function setText(area: HTMLTextAreaElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLTextAreaElement.prototype,
    "value",
  )?.set;
  if (!setter) throw new Error("Expected a textarea value setter.");
  await act(async () => {
    setter.call(area, value);
    area.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

const question: Question = {
  id: "q1",
  prompt: "Explain when a deferred tax liability is recognised.",
  marks: 10,
  markingPoints: [
    {
      id: "p1",
      text: "Temporary difference between carrying amount and tax base",
      marks: 4,
      required: true,
    },
    {
      id: "p2",
      text: "Tax rate expected to apply when the liability settles",
      marks: 6,
      required: false,
    },
  ],
  cites: [{ id: "s1", doc: "ind-as-12.pdf", page: 14 }],
};

const result: GradeResult = {
  questionId: "q1",
  totalAwarded: 7,
  totalAvailable: 10,
  awards: [
    {
      pointId: "p1",
      awarded: true,
      marks: 4,
      evidence: "Carrying amount differs from the tax base",
      comment: "Stated in the scheme's terms.",
    },
    {
      pointId: "p2",
      awarded: true,
      marks: 3,
      evidence: "The rate expected to apply",
      comment: "Partially stated.",
    },
  ],
  missedPoints: [],
  citationIssues: [],
  verdict: "pass",
};

let db: PracticeDb;

beforeAll(async () => {
  installFakeIndexedDb();
  db = await open();
});

beforeEach(async () => {
  const transaction = db.transaction(
    ["cards", "attempts", "history"],
    "readwrite",
  );
  await Promise.all([
    transaction.objectStore("cards").clear(),
    transaction.objectStore("attempts").clear(),
    transaction.objectStore("history").clear(),
  ]);
  await transaction.done;
});

afterEach(async () => {
  for (const cleanup of cleanups.splice(0)) await cleanup();
});

describe("PracticeWorkspace", () => {
  it("persists a graded attempt and schedules the card forward", async () => {
    const startedAt = Date.now();
    const calls: { answer: string; questionId: string; sources: number }[] = [];
    const onSchedule = () => undefined;
    const gradeAnswer: GradeAnswer = async (input) => {
      calls.push({
        answer: input.answer,
        questionId: input.question.id,
        sources: input.sourceChunks.length,
      });
      return result;
    };
    const scheduled: string[] = [];
    const container = await render(
      createElement(PracticeWorkspace, {
        courseId: "course-1",
        questions: [question],
        gradeAnswer,
        onSchedule: (card) => {
          onSchedule();
          scheduled.push(card.questionId);
        },
      }),
    );

    await waitFor(
      () => Boolean(container.querySelector('button[data-question-id="q1"]')),
      "the queue row",
    );
    await act(async () => click(container.querySelector('button[data-question-id="q1"]')));
    await waitFor(
      () => Boolean(container.querySelector("textarea")),
      "the answer sheet",
    );

    const area = container.querySelector("textarea");
    if (!area) throw new Error("Expected a textarea.");
    await setText(area, "  A temporary difference arises on recognition.  ");
    const form = container.querySelector("form");
    if (!form) throw new Error("Expected a form.");
    await act(async () => {
      form.requestSubmit();
    });
    await waitFor(
      () => (container.textContent ?? "").includes("Marked answer"),
      "the marked sheet",
    );

    expect(calls).toEqual([
      {
        answer: "A temporary difference arises on recognition.",
        questionId: "q1",
        sources: 1,
      },
    ]);
    expect(scheduled).toEqual(["q1"]);

    const cards = await getCards(db);
    expect(cards).toHaveLength(1);
    expect(cards[0].questionId).toBe("q1");
    expect(cards[0].scheduling.due.getTime()).toBeGreaterThan(startedAt);
    expect(cards[0].scores).toEqual([0.7]);

    const attempts = await getAttempts(db, "q1");
    expect(attempts).toHaveLength(1);
    expect(attempts[0].result.totalAwarded).toBe(7);
  });

  it("is honestly empty when the course has no questions", async () => {
    const container = await render(
      createElement(PracticeWorkspace, { courseId: "course-empty" }),
    );
    await waitFor(
      () => (container.textContent ?? "").includes("Nothing is queued."),
      "the empty queue",
    );
    expect(container.textContent).toContain(
      "This course has no practice questions yet.",
    );
    expect(container.textContent).toContain("0 due · 0 later");
  });

  it("disables the submit with a reason when no marker is injected", async () => {
    const container = await render(
      createElement(PracticeWorkspace, {
        courseId: "course-1",
        questions: [question],
      }),
    );
    await waitFor(
      () => Boolean(container.querySelector('button[data-question-id="q1"]')),
      "the queue row",
    );
    await act(async () => click(container.querySelector('button[data-question-id="q1"]')));
    await waitFor(
      () => Boolean(container.querySelector("textarea")),
      "the answer sheet",
    );

    const area = container.querySelector("textarea");
    const submit = container.querySelector('button[type="submit"]');
    expect(area?.disabled).toBe(true);
    expect((submit as HTMLButtonElement | null)?.disabled).toBe(true);
    expect(container.textContent).toContain(
      "Marking is off. The model is not connected yet.",
    );
  });
});
