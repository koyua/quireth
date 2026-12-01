import { describe, expect, it } from "vitest";
import type { Chunk } from "./types";
import { buildIndex } from "./bm25";
import { rank } from "./rank";

function chunk(
  id: string,
  text: string,
  identifiers: string[] = [],
  page = 1,
): Chunk {
  return {
    id,
    docId: "doc",
    sectionPath: [],
    pageFrom: page,
    pageTo: page,
    text,
    kind: "prose",
    identifiers,
  };
}

describe("rank", () => {
  it("pins an identifier match above a stronger lexical match", () => {
    const lease = chunk(
      "lease",
      "Ind AS 116 governs lease accounting and replaces AS 19.",
      ["ind as 116", "as 19"],
      10,
    );
    const lexical = chunk(
      "lexical",
      "lease lease lease lease lease lease lease lease lease lease",
      [],
      20,
    );
    const other = chunk(
      "other",
      "Depreciation of plant and equipment.",
      [],
      30,
    );
    const chunks = [lexical, other, lease];
    const ranked = rank("Ind AS 116 lease", buildIndex(chunks), chunks);
    expect(ranked[0].id).toBe("lease");
    expect(ranked[0].reason).toBe("both");
    expect(ranked.some((entry) => entry.id === "lexical")).toBe(true);
  });

  it("marks a pinned chunk with no lexical overlap as identifier-only", () => {
    const pinned = chunk(
      "pinned",
      "Contractor payments are covered in this paragraph.",
      ["section 194c"],
      10,
    );
    const other = chunk("other", "Something entirely unrelated.", [], 20);
    const chunks = [pinned, other];
    const ranked = rank("Section 194C", buildIndex(chunks), chunks);
    expect(ranked).toHaveLength(1);
    expect(ranked[0].id).toBe("pinned");
    expect(ranked[0].reason).toBe("identifier");
  });

  it("falls back to lexical ranking when the query has no identifier", () => {
    const a = chunk("a", "Lease accounting under the new standard.", [], 1);
    const b = chunk("b", "Lease payments are discounted.", [], 2);
    const chunks = [a, b];
    const ranked = rank("lease accounting", buildIndex(chunks), chunks);
    expect(ranked.length).toBeGreaterThan(0);
    expect(ranked.every((entry) => entry.reason === "lexical")).toBe(true);
    expect(ranked[0].id).toBe("a");
  });

  it("does not pin anything when the named identifier is absent", () => {
    const a = chunk("a", "Lease accounting under the new standard.", [], 1);
    const b = chunk("b", "Lease payments are discounted.", [], 2);
    const chunks = [a, b];
    const ranked = rank("Ind AS 999 lease", buildIndex(chunks), chunks);
    expect(ranked.length).toBeGreaterThan(0);
    expect(ranked.every((entry) => entry.reason === "lexical")).toBe(true);
  });

  it("respects the limit while keeping pinned results first", () => {
    const pinned = Array.from({ length: 3 }, (_, index) =>
      chunk(
        `p${index}`,
        `Paragraph ${index} about leases.`,
        ["ind as 116"],
        index + 1,
      ),
    );
    const lexical = Array.from({ length: 3 }, (_, index) =>
      chunk(`l${index}`, "leases leases leases leases", [], index + 10),
    );
    const chunks = [...lexical, ...pinned];
    const ranked = rank("Ind AS 116 leases", buildIndex(chunks), chunks, 2);
    expect(ranked).toHaveLength(2);
    expect(ranked.every((entry) => entry.id.startsWith("p"))).toBe(true);
  });
});
