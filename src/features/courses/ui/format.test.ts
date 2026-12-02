import { describe, expect, it } from "vitest";
import type { DocMeta } from "../model/types";
import {
  courseNameFromFile,
  emptyPageNote,
  likelyScanned,
  progressLabel,
  summarizeDocs,
} from "./format";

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

describe("summarizeDocs", () => {
  it("counts documents, pages and pages without text", () => {
    expect(
      summarizeDocs([
        doc({ pages: 10, emptyPages: [] }),
        doc({ id: "doc-2", pages: 5, emptyPages: [2, 4, 5] }),
      ]),
    ).toEqual({ documents: 2, pages: 15, emptyPages: 3 });
  });

  it("is zeros for an empty shelf", () => {
    expect(summarizeDocs([])).toEqual({
      documents: 0,
      pages: 0,
      emptyPages: 0,
    });
  });
});

describe("emptyPageNote", () => {
  it("says nothing when every page yielded text", () => {
    expect(emptyPageNote(doc())).toBeNull();
  });

  it("reports a few blank pages without calling the book a scan", () => {
    const note = emptyPageNote(
      doc({ pages: 100, emptyPages: [1, 50, 99] }),
    );
    expect(note).toBe("3 pages yielded no text.");
    expect(likelyScanned(doc({ pages: 100, emptyPages: [1, 50, 99] }))).toBe(
      false,
    );
  });

  it("calls a fifth-empty book a scan", () => {
    const scanned = doc({
      pages: 10,
      emptyPages: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    });
    expect(likelyScanned(scanned)).toBe(true);
    expect(emptyPageNote(scanned)).toBe(
      "10 pages have no text layer — this looks like a scanned book.",
    );
  });

  it("uses the singular for one page", () => {
    expect(emptyPageNote(doc({ pages: 40, emptyPages: [7] }))).toBe(
      "1 page yielded no text.",
    );
  });

  it("treats three empty pages as a scan even in a short extract", () => {
    const short = doc({ pages: 5, emptyPages: [1, 2, 3] });
    expect(likelyScanned(short)).toBe(true);
  });

  it("treats a document with no text on any page as a scan", () => {
    const twoPageScan = doc({ pages: 2, emptyPages: [1, 2] });
    expect(likelyScanned(twoPageScan)).toBe(true);
    expect(emptyPageNote(twoPageScan)).toBe(
      "2 pages have no text layer — this looks like a scanned book.",
    );
  });
});

describe("courseNameFromFile", () => {
  it("turns a Windows path into a readable course name", () => {
    expect(courseNameFromFile("C:\\books\\Ind AS 19_notes.pdf")).toBe(
      "Ind AS 19 notes",
    );
  });

  it("drops the extension and trailing separators", () => {
    expect(courseNameFromFile("chapter-03.pdf")).toBe("chapter 03");
  });

  it("falls back when there is no stem", () => {
    expect(courseNameFromFile(".pdf")).toBe("Untitled course");
  });
});

describe("progressLabel", () => {
  it("shows a real page count once pdfjs reports one", () => {
    expect(progressLabel({ done: 3, total: 214 })).toBe(
      "Reading page 3 of 214",
    );
  });

  it("does not invent a count before the first page returns", () => {
    expect(progressLabel(null)).toBe("Reading the PDF…");
  });
});
