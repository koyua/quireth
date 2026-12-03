import { describe, expect, it } from "vitest";
import type { Chunk } from "./types";
import { buildIndex, search, tokenize } from "./bm25";

function chunk(id: string, text: string, identifiers: string[] = []): Chunk {
  return {
    id,
    docId: "doc",
    sectionPath: [],
    pageFrom: 1,
    pageTo: 1,
    text,
    kind: "prose",
    identifiers,
  };
}

describe("bm25", () => {
  it("keeps alphanumeric identifiers whole and lowercased", () => {
    expect(tokenize("Section 194C and s.194C")).toEqual([
      "section",
      "194c",
      "and",
      "s",
      "194c",
    ]);
    expect(tokenize("Ind AS 116")).toEqual(["ind", "as", "116"]);
  });

  it("orders hits by BM25 relevance", () => {
    const chunks = [
      chunk(
        "a",
        "Capital budgeting is the process of planning long term investments.",
      ),
      chunk(
        "b",
        "Capital markets allocate funds between savers and borrowers.",
      ),
      chunk(
        "c",
        "Capital budgeting for a project weighs cash flows against the cost of capital.",
      ),
    ];
    const hits = search(buildIndex(chunks), "capital budgeting");
    expect(
      hits
        .map((hit) => hit.id)
        .slice(0, 2)
        .sort(),
    ).toEqual(["a", "c"]);
    expect(hits[0].score).toBeGreaterThanOrEqual(hits[1].score);
  });

  it("finds a section identifier without stemming the digits away", () => {
    const chunks = [
      chunk("a", "Section 194C governs contractor payments."),
      chunk("b", "Section 194 governs something else entirely."),
    ];
    const index = buildIndex(chunks);
    expect(search(index, "194c").map((hit) => hit.id)).toEqual(["a"]);
    expect(search(index, "194").map((hit) => hit.id)).toContain("a");
  });

  it("drops stopwords from the query and survives a stopword-only query", () => {
    const chunks = [chunk("a", "The cost of capital is the discount rate.")];
    const index = buildIndex(chunks);
    expect(search(index, "the of").length).toBe(0);
    expect(search(index, "the cost of capital").map((hit) => hit.id)).toEqual([
      "a",
    ]);
  });

  it("respects the result limit", () => {
    const chunks = Array.from({ length: 5 }, (_, index) =>
      chunk(`c${index}`, "Capital budgeting applies to every project."),
    );
    expect(search(buildIndex(chunks), "capital", 2)).toHaveLength(2);
    expect(search(buildIndex(chunks), "capital", 10)).toHaveLength(5);
  });
});
