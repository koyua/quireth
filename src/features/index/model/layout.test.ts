import { describe, expect, it } from "vitest";
import type { PageItem, PageText } from "./types";
import { detectHeadings } from "./outline";
import { buildRows, detectTableRanges, layoutBlocks } from "./layout";

function item(
  text: string,
  x: number,
  y: number,
  fontSize = 10,
  bold = false,
  width = 100,
): PageItem {
  return { text, x, y, width, height: fontSize, fontSize, bold };
}

function page(pageNumber: number, items: PageItem[]): PageText {
  return { page: pageNumber, items, width: 595, height: 1500 };
}

describe("layout", () => {
  it("groups items on one baseline into a tabular row", () => {
    const rows = buildRows(
      page(1, [
        item("Revenue", 50, 100, 10, false, 100),
        item("1,200", 200, 100, 10, false, 80),
      ]),
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].cells).toHaveLength(2);
    expect(rows[0].text).toBe("Revenue 1,200");
    expect(rows[0].tabular).toBe(true);
  });

  it("detects a numeric table and renders it as one block", () => {
    const rows = Array.from({ length: 5 }, (_, index) =>
      item("Revenue", 50, 100 + index * 14),
    );
    const second = Array.from({ length: 5 }, (_, index) =>
      item("Cost", 250, 100 + index * 14),
    );
    const third = Array.from({ length: 5 }, (_, index) =>
      item("1,200", 450, 100 + index * 14),
    );
    const text = page(1, [...rows, ...second, ...third]);
    const ranges = detectTableRanges(buildRows(text));
    expect(ranges).toEqual([{ from: 0, to: 4 }]);

    const blocks = layoutBlocks([text], []);
    expect(blocks).toHaveLength(1);
    expect(blocks[0].t).toBe("table");
    if (blocks[0].t === "table") {
      expect(blocks[0].text).toContain("Revenue | Cost | 1,200");
    }
  });

  it("merges consecutive prose lines but keeps list items separate", () => {
    const prose = layoutBlocks(
      [
        page(1, [
          item("The first part of a sentence", 40, 100, 10, false, 460),
          item("continues on the next line.", 40, 112, 10, false, 460),
        ]),
      ],
      [],
    );
    expect(prose).toHaveLength(1);
    if (prose[0].t === "text") {
      expect(prose[0].text).toBe(
        "The first part of a sentence continues on the next line.",
      );
    }

    const bullets = layoutBlocks(
      [
        page(1, [
          item(
            "• first point about capital budgeting",
            40,
            100,
            10,
            false,
            460,
          ),
          item("• second point about risk analysis", 40, 112, 10, false, 460),
        ]),
      ],
      [],
    );
    expect(bullets).toHaveLength(2);
    expect(bullets.every((block) => block.t === "text" && block.listish)).toBe(
      true,
    );
  });

  it("turns a near-empty page into a figure block carrying its page", () => {
    const blocks = layoutBlocks([page(7, [item("Figure 4.2", 40, 100)])], []);
    expect(blocks).toEqual([{ t: "figure", page: 7, text: "Figure 4.2" }]);
  });

  it("keeps a sparse page's heading and still emits a citable figure", () => {
    const text = page(8, [item("Diagram of the cycle", 40, 30, 14, true)]);
    const blocks = layoutBlocks([text], detectHeadings([text]));
    expect(blocks.map((block) => block.t)).toEqual(["heading", "figure"]);
    const figure = blocks[1];
    if (figure.t === "figure") {
      expect(figure.page).toBe(8);
      expect(figure.text).toBe("");
    }
  });

  it("marks a heading row from the outline", () => {
    const text = page(1, [
      item("Chapter 1 Capital Budgeting", 40, 60, 18, true, 460),
      ...Array.from({ length: 10 }, (_, index) =>
        item(
          "Capital budgeting is the planning of long term investment decisions.",
          40,
          100 + index * 14,
          10,
          false,
          460,
        ),
      ),
    ]);
    const blocks = layoutBlocks([text], detectHeadings([text]));
    expect(blocks[0].t).toBe("heading");
    if (blocks[0].t === "heading") {
      expect(blocks[0].title).toBe("Chapter 1 Capital Budgeting");
      expect(blocks[0].level).toBe(1);
    }
  });
});
