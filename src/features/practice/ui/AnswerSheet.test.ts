// @vitest-environment happy-dom
import { act, createElement, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import type { Question } from "../model/types";
import { AnswerSheet } from "./AnswerSheet";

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

async function submit(container: HTMLElement) {
  const form = container.querySelector("form");
  if (!form) throw new Error("Expected a form.");
  await act(async () => {
    form.requestSubmit();
  });
}

const question: Question = {
  id: "q1",
  prompt: "Explain when a deferred tax liability is recognised.",
  marks: 4,
  markingPoints: [
    {
      id: "p1",
      text: "Temporary difference between carrying amount and tax base",
      marks: 2,
      required: true,
    },
    {
      id: "p2",
      text: "Tax rate expected to apply when the liability settles",
      marks: 2,
      required: false,
    },
  ],
  cites: [{ id: "s1", doc: "ind-as-12.pdf", page: 14 }],
};

afterEach(async () => {
  for (const cleanup of cleanups.splice(0)) await cleanup();
});

describe("AnswerSheet", () => {
  it("rejects a blank answer before calling the marker", async () => {
    const calls: string[] = [];
    const container = await render(
      createElement(AnswerSheet, {
        question,
        onSubmit: (answer) => {
          calls.push(answer);
        },
      }),
    );

    const area = container.querySelector("textarea");
    if (!area) throw new Error("Expected a textarea.");
    await setText(area, "   \n  ");
    await submit(container);

    expect(calls).toEqual([]);
    expect(container.textContent).toContain("Write an answer before submitting.");
  });

  it("submits the trimmed answer on Ctrl+Enter", async () => {
    const calls: string[] = [];
    const container = await render(
      createElement(AnswerSheet, {
        question,
        onSubmit: (answer) => {
          calls.push(answer);
        },
      }),
    );

    const area = container.querySelector("textarea");
    if (!area) throw new Error("Expected a textarea.");
    await setText(area, "  A temporary difference arises.  ");
    expect(container.textContent).toContain("4 words");
    await act(async () => {
      area.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Enter",
          ctrlKey: true,
          bubbles: true,
        }),
      );
    });

    expect(calls).toEqual(["A temporary difference arises."]);
  });

  it("keeps the submit inert without a model", async () => {
    const container = await render(
      createElement(AnswerSheet, {
        question,
        onSubmit: () => undefined,
        disabledReason: "The model is not connected yet.",
      }),
    );

    const area = container.querySelector("textarea");
    expect(area?.disabled).toBe(true);
    const button = container.querySelector('button[type="submit"]');
    expect((button as HTMLButtonElement | null)?.disabled).toBe(true);
    expect(container.textContent).toContain(
      "Marking is off. The model is not connected yet.",
    );
    expect(container.textContent).toContain("1 cited page");
  });
});
