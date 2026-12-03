import { describe, expect, it } from "vitest";
import type { RankedChunk } from "../../index/model/rank";
import {
  citationFor,
  contextFor,
  docNameFor,
  rememberDocName,
  truncateAtBoundary,
} from "./context";

function ranked(overrides: Partial<RankedChunk> = {}): RankedChunk {
  return {
    id: "doc-a:2:0:abcd1234",
    docId: "doc-a",
    sectionPath: ["Capital Budgeting", "Cash flows"],
    pageFrom: 2,
    pageTo: 3,
    text: "First sentence about capital budgeting. Second sentence about risk.",
    kind: "prose",
    identifiers: [],
    reason: "lexical",
    ...overrides,
  };
}

describe("citationFor", () => {
  it("names the document, section and page range", () => {
    rememberDocName("doc-a", "Chapter 1.pdf");
    expect(citationFor(ranked(), 2)).toBe(
      "[2] Chapter 1.pdf — Capital Budgeting › Cash flows (pp. 2-3)",
    );
  });

  it("collapses a single-page range and falls back to the doc id", () => {
    expect(citationFor(ranked({ docId: "doc-z", pageFrom: 7, pageTo: 7 }), 1)).toBe(
      "[1] doc-z — Capital Budgeting › Cash flows (p. 7)",
    );
  });
});

describe("truncateAtBoundary", () => {
  it("returns the whole text when it already fits", () => {
    expect(truncateAtBoundary("Short and complete.", 100)).toBe(
      "Short and complete.",
    );
  });

  it("keeps whole paragraphs before touching sentences", () => {
    const text = "First paragraph stays.\n\nSecond paragraph is dropped.";
    expect(truncateAtBoundary(text, 25)).toBe("First paragraph stays.");
  });

  it("never returns half a sentence", () => {
    const text = "Alpha sentence ends here. Beta sentence ends here.";
    expect(truncateAtBoundary(text, 30)).toBe("Alpha sentence ends here.");
  });

  it("returns nothing when a single sentence cannot fit", () => {
    expect(truncateAtBoundary("A very long sentence indeed.", 10)).toBe("");
    expect(truncateAtBoundary("A very long sentence indeed.", 0)).toBe("");
  });
});

describe("contextFor", () => {
  it("renders one citation block per chunk in rank order", () => {
    rememberDocName("doc-a", "Chapter 1.pdf");
    const out = contextFor(
      [
        ranked(),
        ranked({
          id: "doc-a:9:0:beef",
          pageFrom: 9,
          pageTo: 9,
          sectionPath: ["Risk Analysis"],
          text: "Beta content.",
        }),
      ],
      10_000,
    );
    expect(out.startsWith("[1] Chapter 1.pdf")).toBe(true);
    expect(out).toContain("[2] Chapter 1.pdf — Risk Analysis (p. 9)");
    expect(out.indexOf("[1]")).toBeLessThan(out.indexOf("[2]"));
    expect(out).toContain("First sentence about capital budgeting.");
  });

  it("never exceeds the character budget", () => {
    rememberDocName("doc-a", "Chapter 1.pdf");
    const chunks = [
      ranked(),
      ranked({
        id: "doc-a:4:0:cafe",
        text: "A much longer body that will not fit in a small budget at all. It keeps going.",
      }),
    ];
    const full = contextFor(chunks, 100_000);
    for (let budget = 0; budget <= full.length; budget += 1) {
      expect(contextFor(chunks, budget).length).toBeLessThanOrEqual(budget);
    }
  });

  it("truncates on a sentence boundary and marks the cut", () => {
    rememberDocName("doc-a", "Chapter 1.pdf");
    const text =
      "Alpha sentence ends here. Beta sentence ends here. Gamma sentence ends here.";
    const out = contextFor([ranked({ pageFrom: 2, pageTo: 2, text })], 85);
    expect(out.endsWith("…")).toBe(true);
    const body = out.slice(out.indexOf("\n") + 1, -1);
    expect(text.startsWith(body)).toBe(true);
    expect(body.endsWith(".")).toBe(true);
  });

  it("drops a chunk without room for one whole sentence", () => {
    rememberDocName("doc-a", "Chapter 1.pdf");
    const out = contextFor(
      [
        ranked({
          text: "An extremely long single sentence that no small budget can hold without cutting it.",
        }),
      ],
      60,
    );
    expect(out).toBe("");
  });

  it("skips empty chunk text", () => {
    rememberDocName("doc-a", "Chapter 1.pdf");
    expect(contextFor([ranked({ text: "   " })], 1_000)).toBe("");
  });
});
