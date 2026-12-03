import { describe, expect, it } from "vitest";
import type { Lesson } from "../../lesson/model/schema";
import type { DocMeta } from "../model/types";
import {
  MISSING_DOC_NAME,
  briefQuote,
  citationsFromChunks,
  citationsFromLesson,
} from "./citations";

const docs: DocMeta[] = [
  {
    id: "doc-a",
    courseId: "course-1",
    name: "costing.pdf",
    path: "/books/costing.pdf",
    pages: 120,
    emptyPages: [],
    addedAt: 1,
  },
  {
    id: "doc-b",
    courseId: "course-1",
    name: "law.pdf",
    path: "/books/law.pdf",
    pages: 80,
    emptyPages: [],
    addedAt: 2,
  },
];

function lessonWith(
  citations: readonly { docId: string; page: number; quote?: string }[],
): Lesson {
  return {
    id: "lesson-1",
    title: "Standard costing",
    subject: "Costing",
    examTarget: "Semester 4 finals",
    estimatedMinutes: 8,
    sections: [
      {
        title: "Variances",
        blocks: citations.map((cite, index) => ({
          kind: "prose" as const,
          spans: [{ kind: "text" as const, text: `Point ${index}` }],
          cite,
        })),
      },
    ],
  };
}

describe("citationsFromLesson", () => {
  it("lists a page once even when several blocks cite it", () => {
    const lesson = lessonWith([
      { docId: "doc-a", page: 12 },
      { docId: "doc-a", page: 12, quote: "A variance" },
      { docId: "doc-b", page: 44 },
    ]);

    expect(citationsFromLesson(lesson, docs)).toEqual([
      { docId: "doc-a", docName: "costing.pdf", page: 12, quote: undefined },
      { docId: "doc-b", docName: "law.pdf", page: 44, quote: undefined },
    ]);
  });

  it("keeps the quote from the first citation of a page", () => {
    const lesson = lessonWith([
      { docId: "doc-a", page: 12, quote: "first" },
      { docId: "doc-a", page: 12, quote: "second" },
    ]);

    expect(citationsFromLesson(lesson, docs)[0]?.quote).toBe("first");
  });

  it("names a source the course no longer has", () => {
    const lesson = lessonWith([{ docId: "gone", page: 3 }]);

    expect(citationsFromLesson(lesson, docs)).toEqual([
      {
        docId: "gone",
        docName: MISSING_DOC_NAME,
        page: 3,
        quote: undefined,
      },
    ]);
  });
});

describe("citationsFromChunks", () => {
  it("keeps rank order and collapses chunks from the same page", () => {
    const citations = citationsFromChunks(
      [
        { docId: "doc-b", pageFrom: 8, text: "Second document, page eight." },
        { docId: "doc-a", pageFrom: 2, text: "A first sentence." },
        { docId: "doc-a", pageFrom: 2, text: "Another chunk on page two." },
      ],
      docs,
    );

    expect(citations.map((entry) => `${entry.docName}:${entry.page}`)).toEqual([
      "law.pdf:8",
      "costing.pdf:2",
    ]);
    expect(citations[1]?.quote).toBe("A first sentence.");
  });
});

describe("briefQuote", () => {
  it("collapses whitespace", () => {
    expect(briefQuote("one\n\n two\tthree")).toBe("one two three");
  });

  it("cuts at a word boundary and marks the cut", () => {
    const quote = briefQuote("alpha beta gamma delta epsilon", 18);
    expect(quote.endsWith("…")).toBe(true);
    expect(quote.length).toBeLessThanOrEqual(18);
    expect(quote).not.toContain("gam…");
  });

  it("leaves a short quote alone", () => {
    expect(briefQuote("  short.  ")).toBe("short.");
  });
});
