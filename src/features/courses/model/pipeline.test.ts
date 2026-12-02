import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PageItem, PageText } from "../../index/model/types";
import type { DocMeta, Extraction } from "./types";
import {
  buildCourseIndex,
  emptyPageNumbers,
  ingestDocument,
  invalidateCourseIndex,
  retrieveFor,
  type IngestStage,
} from "./pipeline";

/**
 * IndexedDB does not exist under the node test environment, so the store and
 * the PDF reader are replaced by an in-memory equivalent. Everything under
 * test — extraction wiring, chunking, index caching, ranking — stays real.
 */
const feed = vi.hoisted(() => ({
  pages: [] as PageText[],
  docs: [] as DocMeta[],
  extractions: new Map<string, Extraction>(),
  reads: [] as string[],
  puts: [] as string[],
  seq: 0,
  clock: 0,
}));

vi.mock("./extract", () => ({
  readPdfFile: async (path: string) => {
    feed.reads.push(path);
    return new Uint8Array([1, 2, 3]);
  },
  extractPdf: async (
    _data: Uint8Array,
    onProgress?: (done: number, total: number) => void,
  ) => {
    for (let index = 0; index < feed.pages.length; index += 1) {
      onProgress?.(index + 1, feed.pages.length);
    }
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
    feed.puts.push(extraction.docId);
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

function item(
  text: string,
  x: number,
  y: number,
  fontSize = 10,
  bold = false,
  width = 460,
): PageItem {
  return { text, x, y, width, height: fontSize, fontSize, bold };
}

function page(pageNumber: number, items: PageItem[]): PageText {
  return { page: pageNumber, items, width: 595, height: 1600 };
}

const line = (index: number) =>
  `Capital budgeting decision ${index} weighs discounted inflows against the initial outlay for the project.`;

function chapterPages(): PageText[] {
  return [
    page(1, [
      item("Chapter 1 Capital Budgeting", 40, 60, 18, true),
      ...Array.from({ length: 12 }, (_, index) =>
        item(line(index), 40, 100 + index * 14),
      ),
    ]),
    page(
      2,
      Array.from({ length: 12 }, (_, index) =>
        item(line(index + 12), 40, 60 + index * 14),
      ),
    ),
    page(3, [item("Figure 3.1 Payback chart", 40, 100)]),
    page(4, [
      item("Chapter 2 Risk Analysis", 40, 60, 18, true),
      item(
        "Section 194C covers contractor payments and requires tax deducted at source.",
        40,
        100,
      ),
      ...Array.from({ length: 10 }, (_, index) =>
        item(line(index + 24), 40, 120 + index * 14),
      ),
    ]),
  ];
}

function depreciationPages(): PageText[] {
  return [
    page(1, [
      item("Chapter 3 Depreciation", 40, 60, 18, true),
      ...Array.from({ length: 8 }, (_, index) =>
        item(
          `Depreciation charge ${index} is computed on the written down value of the asset block.`,
          40,
          100 + index * 14,
        ),
      ),
    ]),
  ];
}

beforeEach(() => {
  feed.pages = chapterPages();
  feed.docs = [];
  feed.extractions.clear();
  feed.reads = [];
  feed.puts = [];
  feed.seq = 0;
  feed.clock = 0;
  invalidateCourseIndex("course-a");
  invalidateCourseIndex("course-empty");
});

describe("emptyPageNumbers", () => {
  it("flags pages below the character threshold and nothing else", () => {
    const pages = [
      page(1, [item("x".repeat(39), 40, 100)]),
      page(2, [item("x".repeat(40), 40, 100)]),
    ];
    expect(emptyPageNumbers(pages)).toEqual([1]);
  });
});

describe("ingestDocument", () => {
  it("reads, extracts and stores a document with its page metadata", async () => {
    const doc = await ingestDocument({
      courseId: "course-a",
      path: "/library/chapter-1.pdf",
      name: "Chapter 1.pdf",
    });

    expect(feed.reads).toEqual(["/library/chapter-1.pdf"]);
    expect(doc).toMatchObject({
      courseId: "course-a",
      name: "Chapter 1.pdf",
      path: "/library/chapter-1.pdf",
      pages: 4,
      emptyPages: [3],
    });

    const extraction = feed.extractions.get(doc.id);
    expect(extraction).toBeDefined();
    expect(extraction?.chunks.length).toBeGreaterThan(0);
    expect(extraction?.chunks.every((chunk) => chunk.docId === doc.id)).toBe(
      true,
    );
    expect(
      extraction?.chunks.some(
        (chunk) => chunk.sectionPath[0] === "Chapter 1 Capital Budgeting",
      ),
    ).toBe(true);
  });

  it("replaces the extraction instead of duplicating the document", async () => {
    const first = await ingestDocument({
      courseId: "course-a",
      path: "/library/chapter-1.pdf",
      name: "Chapter 1.pdf",
    });
    const second = await ingestDocument({
      courseId: "course-a",
      path: "/library/chapter-1.pdf",
      name: "Chapter 1.pdf",
    });

    expect(feed.docs).toHaveLength(1);
    expect(second.id).toBe(first.id);
    expect(second.addedAt).toBe(first.addedAt);
    expect(feed.extractions.size).toBe(1);
    expect(feed.puts).toEqual([first.id, first.id]);
  });

  it("adds one document per distinct path", async () => {
    await ingestDocument({
      courseId: "course-a",
      path: "/library/chapter-1.pdf",
      name: "Chapter 1.pdf",
    });
    await ingestDocument({
      courseId: "course-a",
      path: "/library/chapter-2.pdf",
      name: "Chapter 2.pdf",
    });
    expect(feed.docs).toHaveLength(2);
  });

  it("falls back to the file name when no name is given", async () => {
    const doc = await ingestDocument({
      courseId: "course-a",
      path: "/library/notes.pdf",
      name: "   ",
    });
    expect(doc.name).toBe("notes.pdf");
  });

  it("reports every stage in order and page-level extraction progress", async () => {
    const events: Array<{ stage: IngestStage; done: number; total: number }> =
      [];
    await ingestDocument({
      courseId: "course-a",
      path: "/library/chapter-1.pdf",
      name: "Chapter 1.pdf",
      onProgress: (stage, done, total) => events.push({ stage, done, total }),
    });

    expect(events[0]).toEqual({ stage: "read", done: 0, total: 1 });
    expect(events).toContainEqual({ stage: "extract", done: 4, total: 4 });
    expect(events[events.length - 1]).toEqual({
      stage: "store",
      done: 1,
      total: 1,
    });
    expect([...new Set(events.map((event) => event.stage))]).toEqual([
      "read",
      "extract",
      "outline",
      "chunks",
      "store",
    ]);
  });
});

describe("buildCourseIndex", () => {
  it("caches per course until invalidated", async () => {
    await ingestDocument({
      courseId: "course-a",
      path: "/library/chapter-1.pdf",
      name: "Chapter 1.pdf",
    });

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
    const doc = await ingestDocument({
      courseId: "course-a",
      path: "/library/chapter-1.pdf",
      name: "Chapter 1.pdf",
    });

    const hits = await retrieveFor(
      "course-a",
      "Section 194C contractor payments",
    );
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0].docId).toBe(doc.id);
    expect(hits[0].identifiers).toContain("section 194c");
    expect(hits[0].pageFrom).toBe(4);
    expect(hits[0].pageTo).toBe(4);
    expect(hits[0].sectionPath).toEqual(["Chapter 2 Risk Analysis"]);
    expect(hits[0].text).toContain("Section 194C");
  });

  it("honours the limit and returns nothing for an empty course", async () => {
    await ingestDocument({
      courseId: "course-a",
      path: "/library/chapter-1.pdf",
      name: "Chapter 1.pdf",
    });
    const hits = await retrieveFor("course-a", "capital budgeting", 1);
    expect(hits).toHaveLength(1);
    expect(await retrieveFor("course-empty", "capital budgeting")).toEqual([]);
  });

  it("sees a newly ingested document after the cache is invalidated", async () => {
    await ingestDocument({
      courseId: "course-a",
      path: "/library/chapter-1.pdf",
      name: "Chapter 1.pdf",
    });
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
