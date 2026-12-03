import type { Block, Lesson, SourceRef, Span } from "./schema";

export const CITE: SourceRef = { docId: "sfm-2024", page: 214 };
export const TEXT: Span = { kind: "text", text: "A cash flow." };

/** A complete lesson: every block kind, every span kind, in one section. */
export function validLesson(): Lesson {
  return {
    id: "lesson-tvm-01",
    title: "Time value of money",
    subject: "Financial Management",
    examTarget: "Semester 4 finals",
    estimatedMinutes: 9,
    sections: [
      {
        title: "Why a rupee today is worth more",
        blocks: [
          {
            kind: "prose",
            spans: [
              { kind: "text", text: "An " },
              {
                kind: "term",
                term: "annuity",
                definition: "A series of equal cash flows at fixed intervals.",
                source: { docId: "sfm-2024", page: 214, quote: "annuity" },
              },
              { kind: "text", text: " pays " },
              { kind: "math", latex: "C \\times \\frac{1-(1+r)^{-n}}{r}" },
              { kind: "text", text: " over " },
              { kind: "emphasis", spans: [{ kind: "text", text: "n" }] },
              { kind: "text", text: " periods." },
            ],
            cite: CITE,
          },
          {
            kind: "list",
            ordered: true,
            items: [
              [{ kind: "text", text: "Discount every cash flow." }],
              [{ kind: "text", text: "Sum the present values." }],
            ],
            cite: CITE,
          },
          {
            kind: "formula",
            latex: "PV = \\frac{FV}{(1+r)^n}",
            caption: "Present value of a single sum",
            cite: CITE,
          },
          {
            kind: "table",
            headers: ["Year", "Cash flow"],
            rows: [
              ["1", "1,00,000"],
              ["2", "1,20,000"],
            ],
            caption: "Projected flows",
            cite: CITE,
          },
          {
            kind: "figure",
            figure: {
              kind: "bar",
              data: {
                title: "Cash flows by year",
                unit: "₹",
                groups: [
                  { label: "Year 1", values: [100000] },
                  { label: "Year 2", values: [120000] },
                ],
              },
            },
            caption: "Cash flows over two years",
            cite: CITE,
          },
          {
            kind: "callout",
            tone: "exam",
            spans: [{ kind: "text", text: "Show the discounting step." }],
            cite: CITE,
          },
          {
            kind: "check",
            check: {
              kind: "short",
              prompt: "Compute the present value of the annuity.",
              rubric: {
                maxMarks: 4,
                points: [
                  {
                    id: "rate",
                    text: "Uses the right discount rate",
                    marks: 2,
                  },
                  { id: "flows", text: "Discounts every cash flow", marks: 2 },
                ],
              },
            },
            cite: CITE,
          },
        ],
      },
    ],
  };
}

/** The same lesson carrying one block, for shape-by-shape rejection tests. */
export function withBlock(block: unknown): Lesson {
  const lesson = validLesson();
  return {
    ...lesson,
    sections: [
      {
        title: lesson.sections[0].title,
        blocks: [block as Block],
      },
    ],
  };
}
