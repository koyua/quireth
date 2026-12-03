// @vitest-environment happy-dom
import { act, createElement, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import type { DocMeta } from "../model/types";
import { AskPane, priorTurns } from "./AskPane";
import type { AskTurnRecord } from "./AskTranscript";
import { DocumentList } from "./DocumentList";
import { EmptyState } from "./EmptyState";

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

function click(element: Element | null) {
  if (!element) throw new Error("Expected an element to click.");
  element.dispatchEvent(new MouseEvent("click", { bubbles: true }));
}

function doc(overrides: Partial<DocMeta> = {}): DocMeta {
  return {
    id: "doc-1",
    courseId: "course-1",
    name: "chapter.pdf",
    path: "/books/chapter.pdf",
    pages: 10,
    emptyPages: [],
    addedAt: 1,
    ...overrides,
  };
}

afterEach(async () => {
  for (const cleanup of cleanups.splice(0)) await cleanup();
});

describe("EmptyState", () => {
  it("offers the single first action and states what it will not do", async () => {
    let added = 0;
    const container = await render(
      createElement(EmptyState, { onAddFirstPdf: () => (added += 1) }),
    );

    expect(container.textContent).toContain("No cloud, no upload");
    expect(container.textContent).toContain("No account or sign-in");
    const button = [...container.querySelectorAll("button")].find((entry) =>
      entry.textContent?.includes("Add your first PDF"),
    );
    await act(async () => click(button ?? null));
    expect(added).toBe(1);
  });
});

describe("DocumentList", () => {
  it("asks before removing and only removes after the second click", async () => {
    const removed: DocMeta[] = [];
    const container = await render(
      createElement(DocumentList, {
        docs: [doc({ pages: 120, emptyPages: [4, 5, 6] })],
        onRemove: (entry) => {
          removed.push(entry);
        },
      }),
    );

    expect(container.textContent).toContain("3 pages yielded no text.");
    const trash = container.querySelector('button[aria-label="Remove chapter.pdf"]');
    await act(async () => click(trash));
    const dialog = document.querySelector('[role="dialog"]');
    expect(dialog?.textContent).toContain("Remove?");
    expect(dialog?.textContent).toContain("chapter.pdf");
    expect(removed).toHaveLength(0);

    const confirm = [...(dialog?.querySelectorAll("button") ?? [])].find(
      (entry) => entry.textContent?.trim() === "Remove",
    );
    await act(async () => click(confirm ?? null));
    expect(removed).toHaveLength(1);
  });

  it("locks removal while a lesson is being generated", async () => {
    const container = await render(
      createElement(DocumentList, {
        docs: [doc()],
        onRemove: () => undefined,
        disabled: true,
      }),
    );
    const trash = container.querySelector(
      'button[aria-label="Remove chapter.pdf"]',
    ) as HTMLButtonElement | null;
    expect(trash?.disabled).toBe(true);
  });
});

describe("priorTurns", () => {
  function turn(overrides: Partial<AskTurnRecord>): AskTurnRecord {
    return {
      id: "turn",
      question: "What is an annuity?",
      answer: "A series of equal payments.",
      citations: [],
      searched: true,
      status: "done",
      ...overrides,
    };
  }

  it("keeps finished answers in order and drops failed or live turns", () => {
    const turns = [
      turn({ id: "1", question: "One?", answer: "First." }),
      turn({ id: "2", status: "error", answer: "Half an answer." }),
      turn({ id: "3", status: "streaming", answer: "Still going." }),
      turn({ id: "4", question: "Two?", answer: "Second." }),
    ];

    expect(priorTurns(turns)).toEqual([
      { question: "One?", answer: "First." },
      { question: "Two?", answer: "Second." },
    ]);
  });

  it("ignores an empty answer even when the turn is marked done", () => {
    expect(priorTurns([turn({ answer: "   " })])).toEqual([]);
  });
});

describe("AskPane", () => {
  it("is disabled and says why when no model is supplied", async () => {
    const container = await render(
      createElement(AskPane, {
        courseName: "Costing",
        documentCount: 2,
      }),
    );

    expect(container.textContent).toContain("Questions are disabled.");
    expect(container.textContent).toContain("The model is not connected yet.");
    const textarea = container.querySelector("textarea");
    expect(textarea?.disabled).toBe(true);
    const ask = container.querySelector('button[aria-label="Ask"]');
    expect((ask as HTMLButtonElement | null)?.disabled).toBe(true);
  });
});
