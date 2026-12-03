import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PageItem, PageText } from "../../index/model/types";
import type { DocMeta, Extraction } from "./types";
import {
  buildCourseIndex,
  contextFor,
  ingestDocument,
  invalidateCourseIndex,
  retrieveFor,
} from "./pipeline";

/**
 * Same in-memory seams as the ingest tests: IndexedDB and pdfjs do not exist
 * under the node environment, but chunking, indexing, ranking and context
 * rendering are the real implementations.
 */
const feed = vi.hoisted(() => ({
  pages: [] as PageText[],
  docs: [] as DocMeta[],
  extractions: new Map<string, Extraction>(),
  seq: 0,
  clock: 0,
}));

vi.mock("./extract", () => ({
  readPdfFile: async () => new Uint8Array([1]),
  extractPdf: async (
    _data: Uint8Array,
    onProgress?: (done: number, total: number) => void,
  ) => {
    onProgress?.(feed.pages.length, feed.pages.length);
    return feed.pages;
  },
}));

vi.mock("./store", () => ({
  listDocs: async (courseId: string) =>
    feed.docs
      .filter((doc) => doc.courseId === courseId)
      .sort((a, b) => a.addedAt - b.addedAt),
  addDoc: async (input: Omit<DocMeta, "id" | "addedAt">) => {
    feed.seq += 1;
    feed.clock += 1;
    const doc: DocMeta = {
      ...input,
      id: `doc-${feed.seq}`,
      addedAt: feed.clock,
    };
    feed.docs.push(doc);
    return doc;
  },
  putExtraction: async (extraction: Extraction) => {
    feed.extractions.set(extraction.docId, extraction);
  },
  courseChunks: async (courseId: string) =>
    feed.docs
      .filter((doc) => doc.courseId === courseId)
      .map((doc) => ({
        docId: doc.id,
        chunks: feed.extractions.get(doc.id)?.chunks ?? [],
      }))
      .filter((group) => group.chunks.length > 0),
}));

function item(text: string, x: number, y: number, fontSize = 10): PageItem {
  return { text, x, y, width: 460, height: fontSize, fontSize, bold: false };
}

function page(pageNumber: number, items: PageItem[]): PageText {
  return { page: pageNumber, items, width: 595, height: 1600 };
}

const line = (index: number) =>
  `Capital budgeting decision ${index} weighs discounted inflows against the initial outlay for the project.`;

function chapterPages(): PageText[] {
  const rows = Array.from({ length: 10 }, (_, index) => index);
  return [
    page(1, [
      item("Chapter 1 Capital Budgeting", 40, 60, 18),
      ...rows.map((row) => item(line(row), 40, 100 + row * 14)),
    ]),
    page(2, [
      item(
        "Section 194C covers contractor payments and requires tax deducted at source.",
        40,
        60,
      ),
      ...rows.map((row) => item(line(row + 10), 40, 100 + row * 14)),
    ]),
  ];
}

function depreciationPages(): PageText[] {
  return [
    page(
      1,
      Array.from({ length: 8 }, (_, index) =>
        item(
          `Depreciation charge ${index} is computed on the written down value of the asset block.`,
          40,
          100 + index * 14,
        ),
      ),
    ),
  ];
}

async function ingestChapter(courseId: string, path = "/library/chapter-1.pdf") {
  return ingestDocument({ courseId, path, name: "Chapter 1.pdf" });
}

beforeEach(() => {
  feed.pages = chapterPages();
  feed.docs = [];
  feed.extractions.clear();
  feed.seq = 0;
  feed.clock = 0;
  invalidateCourseIndex("course-a");
  invalidateCourseIndex("course-empty");
});

describe("buildCourseIndex", () => {
  it("caches per course until invalidated", async () => {
    await ingestChapter("course-a");

    const first = await buildCourseIndex("course-a");
    expect(first.chunks.length).toBeGreaterThan(0);
    expect(await buildCourseIndex("course-a")).toBe(first);

    invalidateCourseIndex("course-a");
    const rebuilt = await buildCourseIndex("course-a");
    expect(rebuilt).not.toBe(first);
    expect(rebuilt.chunks).toHaveLength(first.chunks.length);
  });
});

describe("retrieveFor", () => {
  it("returns ranked chunks carrying the citation fields", async () => {
    const doc = await ingestChapter("course-a");

    const hits = await retrieveFor(
      "course-a",
      "Section 194C contractor payments",
    );
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0].docId).toBe(doc.id);
    expect(hits[0].identifiers).toContain("section 194c");
    expect(hits[0].pageFrom).toBe(1);
    expect(hits[0].pageTo).toBe(2);
    expect(hits[0].sectionPath).toEqual(["Chapter 1 Capital Budgeting"]);
    expect(hits[0].text).toContain("Section 194C");
  });

  it("honours the limit and returns nothing for an empty course", async () => {
    await ingestChapter("course-a");
    const hits = await retrieveFor("course-a", "capital budgeting", 1);
    expect(hits).toHaveLength(1);
    expect(await retrieveFor("course-empty", "capital budgeting")).toEqual([]);
  });

  it("sees a newly ingested document after the cache is invalidated", async () => {
    await ingestChapter("course-a");
    // Warm the cache before the second document exists.
    const before = await retrieveFor("course-a", "depreciation");
    expect(before.some((hit) => hit.text.includes("Depreciation charge"))).toBe(
      false,
    );

    feed.pages = depreciationPages();
    const second = await ingestDocument({
      courseId: "course-a",
      path: "/library/chapter-3.pdf",
      name: "Chapter 3.pdf",
    });

    const after = await retrieveFor("course-a", "depreciation");
    expect(after.some((hit) => hit.docId === second.id)).toBe(true);
  });
});

describe("retrieved context", () => {
  it("renders citations with the document name and page range", async () => {
    await ingestChapter("course-a");
    const hits = await retrieveFor("course-a", "Section 194C", 1);
    const context = contextFor(hits, 4_000);
    expect(context.startsWith("[1] Chapter 1.pdf")).toBe(true);
    expect(context).toContain("(pp. 1-2)");
    expect(context).toContain("Section 194C");
  });
});
