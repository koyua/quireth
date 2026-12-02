// @vitest-environment happy-dom
import { act, createElement, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import type { GradeResult, Question } from "../model/types";
import { MarkedResult } from "./MarkedResult";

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

const question: Question = {
  id: "q1",
  prompt: "Explain the recognition of deferred tax.",
  marks: 10,
  markingPoints: [
    {
      id: "p1",
      text: "Temporary differences between carrying amount and tax base",
      marks: 4,
      required: true,
    },
    {
      id: "p2",
      text: "The rate expected to apply on reversal",
      marks: 3,
      required: false,
    },
    {
      id: "p3",
      text: "An example of a taxable temporary difference",
      marks: 3,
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
      evidence: "Rate expected to apply when it reverses",
      comment: "Correct.",
    },
    {
      pointId: "p3",
      awarded: false,
      marks: 0,
      evidence: null,
      comment: "No example of the reversal was given.",
    },
  ],
  missedPoints: ["An example of a taxable temporary difference"],
  citationIssues: [],
  verdict: "pass",
};

afterEach(async () => {
  for (const cleanup of cleanups.splice(0)) await cleanup();
});

describe("MarkedResult", () => {
  it("renders a missed point as missed, with the marker's reason", async () => {
    const container = await render(
      createElement(MarkedResult, { question, result }),
    );

    const missed = container.querySelectorAll('[data-state="missed"]');
    const earned = container.querySelectorAll('[data-state="earned"]');
    expect(missed).toHaveLength(1);
    expect(earned).toHaveLength(2);
    expect(missed[0].textContent).toContain(
      "An example of a taxable temporary difference",
    );
    expect(missed[0].textContent).toContain(
      "No example of the reversal was given.",
    );
    expect(missed[0].textContent).toContain("0 / 3");
    expect(container.textContent).toContain("1 of 3");
  });

  it("puts missed points before earned points and compares with the exam standard", async () => {
    const container = await render(
      createElement(MarkedResult, { question, result }),
    );

    const html = container.innerHTML;
    expect(html.indexOf('data-state="missed"')).toBeLessThan(
      html.indexOf('data-state="earned"'),
    );
    expect(container.textContent).toContain("7 / 10");
    expect(container.textContent).toContain("70%");
    expect(container.textContent).toContain("Pass standard");
    expect(container.textContent).toContain("Exam floor");
    expect(container.textContent).toContain("At the pass standard.");
  });
});
