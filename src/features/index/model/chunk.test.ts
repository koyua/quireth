import { describe, expect, it } from "vitest";
import type { PageItem, PageText } from "./types";
import { buildOutline } from "./outline";
import { splitSentences, wordCount } from "./text";
import { chunkPages } from "./chunk";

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

const capital = (index: number) =>
  `Capital budgeting decision ${index} requires a careful analysis of projected cash flows and discount rates.`;
const risk = (index: number) =>
  `Risk analysis case ${index} measures the sensitivity of net present value to changed assumptions.`;

function documentPages(): PageText[] {
  return [
    page(1, [
      item("Chapter 1 Capital Budgeting", 40, 60, 18, true),
      ...Array.from({ length: 20 }, (_, index) =>
        item(capital(index), 40, 100 + index * 14),
      ),
    ]),
    page(2, [
      ...Array.from({ length: 20 }, (_, index) =>
        item(capital(index + 20), 40, 60 + index * 14),
      ),
    ]),
    page(3, [
      item("Chapter 2 Risk Analysis", 40, 60, 18, true),
      ...Array.from({ length: 25 }, (_, index) =>
        item(risk(index), 40, 100 + index * 14),
      ),
    ]),
    page(4, [item("Figure 4.2 Ratio analysis chart", 40, 100)]),
  ];
}

describe("chunk", () => {
  it("splits a long section into 250-450 word chunks with one sentence overlap", () => {
    const pages = documentPages();
    const chunks = chunkPages(pages, buildOutline(pages), "doc-a");
    const section = chunks.filter(
      (chunk) => chunk.sectionPath[0] === "Chapter 1 Capital Budgeting",
    );
    expect(section).toHaveLength(2);
    for (const chunk of section) {
      expect(wordCount(chunk.text)).toBeGreaterThanOrEqual(250);
      expect(wordCount(chunk.text)).toBeLessThanOrEqual(450);
      expect(chunk.kind).toBe("prose");
    }
    const sentences = splitSentences(section[0].text);
    expect(section[1].text.startsWith(sentences[sentences.length - 1])).toBe(
      true,
    );
    expect(section[1].pageFrom).toBe(1);
    expect(section[1].pageTo).toBe(2);
  });

  it("never crosses a heading boundary", () => {
    const pages = documentPages();
    const chunks = chunkPages(pages, buildOutline(pages), "doc-a");
    const capitalChunks = chunks.filter((chunk) =>
      chunk.sectionPath.includes("Chapter 1 Capital Budgeting"),
    );
    const riskChunks = chunks.filter((chunk) =>
      chunk.sectionPath.includes("Chapter 2 Risk Analysis"),
    );
    expect(capitalChunks.length).toBeGreaterThan(0);
    expect(riskChunks.length).toBeGreaterThan(0);
    for (const chunk of capitalChunks) {
      expect(chunk.text).not.toContain("Risk analysis case");
    }
    for (const chunk of riskChunks) {
      expect(chunk.text).not.toContain("Capital budgeting decision");
    }
  });

  it("keeps a table as one chunk even past the word cap", () => {
    const rows: PageItem[] = [];
    for (let index = 0; index < 90; index += 1) {
      const y = 100 + index * 14;
      rows.push(item("Section 194C deduction", 50, y, 10, false, 110));
      rows.push(item(`Contractor payment ${index}`, 220, y, 10, false, 120));
      rows.push(item(`${1200 + index}`, 420, y, 10, false, 80));
    }
    const pages = [
      page(1, [item("Chapter 4 Tax Deductions", 40, 60, 18, true), ...rows]),
    ];
    const chunks = chunkPages(pages, buildOutline(pages), "doc-b");
    const tables = chunks.filter((chunk) => chunk.kind === "table");
    expect(tables).toHaveLength(1);
    expect(wordCount(tables[0].text)).toBeGreaterThan(450);
    expect(tables[0].sectionPath).toEqual(["Chapter 4 Tax Deductions"]);
    expect(tables[0].identifiers).toContain("section 194c");
  });

  it("gives a near-empty page a figure chunk that still resolves a citation", () => {
    const pages = [
      page(1, [
        item(
          "A short paragraph about capital budgeting appears on this page.",
          40,
          60,
        ),
      ]),
      page(2, []),
    ];
    const chunks = chunkPages(pages, buildOutline(pages), "doc-c");
    const figure = chunks.find((chunk) => chunk.kind === "figure");
    expect(figure).toBeDefined();
    expect(figure?.pageFrom).toBe(2);
    expect(figure?.pageTo).toBe(2);
    expect(figure?.text).toBe("");
  });

  it("builds a heading chain and classifies lists", () => {
    const nested = [
      page(1, [
        item("Chapter 3 Deductions", 40, 60, 18, true),
        item("3.1 Contractors", 40, 90, 12, true),
        item("3.1.1 Payments", 40, 110, 10, true),
        ...Array.from({ length: 6 }, (_, index) =>
          item(
            `Section 194C covers contractor payments in case ${index} under the rules.`,
            40,
            140 + index * 14,
          ),
        ),
      ]),
    ];
    const nestedChunks = chunkPages(nested, buildOutline(nested), "doc-d");
    expect(nestedChunks[0].sectionPath).toEqual([
      "Chapter 3 Deductions",
      "3.1 Contractors",
      "3.1.1 Payments",
    ]);
    expect(nestedChunks[0].identifiers).toContain("section 194c");

    const list = [
      page(1, [
        item("Chapter 5 Lists", 40, 60, 18, true),
        ...Array.from({ length: 8 }, (_, index) =>
          item(
            `• Point ${index} about capital budgeting.`,
            40,
            100 + index * 14,
          ),
        ),
      ]),
    ];
    const listChunks = chunkPages(list, buildOutline(list), "doc-e");
    expect(listChunks.some((chunk) => chunk.kind === "list")).toBe(true);
  });

  it("produces deterministic ids derived from doc, page, ordinal and content", () => {
    const pages = documentPages();
    const first = chunkPages(pages, buildOutline(pages), "doc-a");
    const second = chunkPages(pages, buildOutline(pages), "doc-a");
    expect(second.map((chunk) => chunk.id)).toEqual(
      first.map((chunk) => chunk.id),
    );
    expect(new Set(first.map((chunk) => chunk.id)).size).toBe(first.length);
    for (const chunk of first) {
      expect(chunk.id).toMatch(
        new RegExp(`^doc-a:${chunk.pageFrom}:\\d+:[0-9a-f]{8}$`),
      );
    }
  });
});
