import { describe, expect, it } from "vitest";
import type { Chunk, OutlineEntry, PageItem, PageText } from "./types";

describe("types", () => {
  it("carries the fields every consumer of a page and chunk depends on", () => {
    const item: PageItem = {
      text: "Section 194C applies.",
      x: 40,
      y: 100,
      width: 460,
      height: 10,
      fontSize: 10,
      bold: false,
    };
    const page: PageText = {
      page: 1,
      items: [item],
      width: 595,
      height: 842,
    };
    const entry: OutlineEntry = {
      level: 1,
      title: "Chapter 1 Deductions",
      page: 1,
    };
    const chunk: Chunk = {
      id: "doc:1:0:00000000",
      docId: "doc",
      sectionPath: [entry.title],
      pageFrom: 1,
      pageTo: 1,
      text: item.text,
      kind: "prose",
      identifiers: ["section 194c"],
    };

    expect(page.page).toBe(1);
    expect(page.items).toContain(item);
    expect(entry.level).toBe(1);
    expect(Object.keys(chunk).sort()).toEqual([
      "docId",
      "id",
      "identifiers",
      "kind",
      "pageFrom",
      "pageTo",
      "sectionPath",
      "text",
    ]);
    expect(chunk.pageTo).toBeGreaterThanOrEqual(chunk.pageFrom);
  });
});
