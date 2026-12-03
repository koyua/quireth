// @vitest-environment happy-dom
import { act, createElement, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { newCard } from "../model/fsrs";
import type { Question } from "../model/types";
import { ReviewQueue } from "./ReviewQueue";
import type { QueueEntry } from "./usePractice";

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

function question(id: string, prompt: string): Question {
  return {
    id,
    prompt,
    marks: 5,
    markingPoints: [
      { id: `${id}-p1`, text: "A point", marks: 5, required: true },
    ],
    cites: [],
  };
}

function entry(id: string, prompt: string, due: string): QueueEntry {
  return {
    question: question(id, prompt),
    card: newCard(id, new Date(due)),
  };
}

const NOW = new Date("2026-06-01T12:00:00Z");

afterEach(async () => {
  for (const cleanup of cleanups.splice(0)) await cleanup();
});

describe("ReviewQueue", () => {
  it("orders every row by due date, due now before later", async () => {
    const items = [
      entry("later", "Later question", "2026-06-04T12:00:00Z"),
      entry("yesterday", "Yesterday question", "2026-05-31T12:00:00Z"),
      entry("now", "Now question", "2026-06-01T11:00:00Z"),
      entry("tomorrow", "Tomorrow question", "2026-06-02T12:00:00Z"),
    ];
    const container = await render(
      createElement(ReviewQueue, {
        items,
        now: NOW,
        onPractice: () => undefined,
      }),
    );

    const opened = [...container.querySelectorAll("button[data-question-id]")].map(
      (button) => button.getAttribute("data-question-id"),
    );
    expect(opened).toEqual(["yesterday", "now", "tomorrow", "later"]);
    expect(container.textContent).toContain("Due now");
    expect(container.textContent).toContain("Later");
  });

  it("opens the question in one click", async () => {
    const opened: string[] = [];
    const container = await render(
      createElement(ReviewQueue, {
        items: [entry("q1", "A question", "2026-05-31T12:00:00Z")],
        now: NOW,
        onPractice: (id) => {
          opened.push(id);
        },
      }),
    );

    const button = container.querySelector('button[data-question-id="q1"]');
    if (!button) throw new Error("Expected a queue row.");
    await act(async () => {
      button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(opened).toEqual(["q1"]);
  });

  it("says plainly when nothing is queued", async () => {
    const container = await render(
      createElement(ReviewQueue, {
        items: [],
        now: NOW,
        onPractice: () => undefined,
      }),
    );
    expect(container.textContent).toContain("Nothing is queued.");
    expect(container.textContent).toContain("no practice questions yet");
  });
});
