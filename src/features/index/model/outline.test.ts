import { describe, expect, it } from "vitest";
import type { PageItem, PageText } from "./types";
import { bodyFontSize, buildOutline, detectHeadings } from "./outline";

function item(text: string, y: number, fontSize = 10, bold = false): PageItem {
  return { text, x: 40, y, width: 460, height: fontSize, fontSize, bold };
}

function page(pageNumber: number, items: PageItem[]): PageText {
  return { page: pageNumber, items, width: 595, height: 842 };
}

const BODY =
  "Capital budgeting is the planning of long term investment decisions by a firm.";

describe("outline", () => {
  it("weights the body size by characters, not by item count", () => {
    const pages = [
      page(1, [
        item("Chapter 1 Capital Budgeting", 60, 18, true),
        item("1.1 Nature of Capital Budgeting", 90, 12, true),
        ...Array.from({ length: 12 }, (_, index) =>
          item(BODY, 120 + index * 14, 10),
        ),
        item("Small print note", 320, 9.5),
      ]),
    ];
    expect(bodyFontSize(pages)).toBe(10);
  });

  it("detects headings at two sizes and ignores an 11pt near miss", () => {
    const pages = [
      page(1, [
        item("Chapter 1 Capital Budgeting", 60, 18, true),
        item("1.1 Nature of Capital Budgeting", 90, 12, true),
        item("An eleven point line is body text", 112, 11),
        ...Array.from({ length: 10 }, (_, index) =>
          item(BODY, 140 + index * 14, 10),
        ),
      ]),
    ];
    const titles = buildOutline(pages).map((entry) => entry.title);
    expect(titles).toContain("Chapter 1 Capital Budgeting");
    expect(titles).toContain("1.1 Nature of Capital Budgeting");
    expect(titles).not.toContain("An eleven point line is body text");
  });

  it("assigns levels 1-3 by descending size", () => {
    const pages = [
      page(1, [
        item("Chapter 1 Capital Budgeting", 60, 18, true),
        item("1.1 Nature of Capital Budgeting", 90, 12, true),
        item("1.1.1 Definitions", 112, 10, true),
        ...Array.from({ length: 10 }, (_, index) =>
          item(BODY, 140 + index * 14, 10),
        ),
      ]),
    ];
    expect(
      buildOutline(pages).map((entry) => [entry.level, entry.title]),
    ).toEqual([
      [1, "Chapter 1 Capital Budgeting"],
      [2, "1.1 Nature of Capital Budgeting"],
      [3, "1.1.1 Definitions"],
    ]);
  });

  it("treats a bold body-size line as a heading but not a bold sentence", () => {
    const pages = [
      page(1, [
        item("Definitions", 60, 10, true),
        item("This bold line is a full sentence about capital.", 74, 10, true),
        ...Array.from({ length: 10 }, (_, index) =>
          item(BODY, 100 + index * 14, 10),
        ),
      ]),
    ];
    const titles = buildOutline(pages).map((entry) => entry.title);
    expect(titles).toContain("Definitions");
    expect(titles).not.toContain(
      "This bold line is a full sentence about capital.",
    );
  });

  it("keeps a chapter title that is the largest text on its page at level 1", () => {
    const pages = [
      page(1, [
        ...Array.from({ length: 10 }, (_, index) =>
          item(BODY, 100 + index * 14, 10),
        ),
      ]),
      page(2, [
        item("Chapter 2 Risk Analysis", 120, 24, true),
        item("This chapter covers sensitivity analysis.", 170, 10),
      ]),
    ];
    const outline = buildOutline(pages);
    expect(outline).toEqual([
      { level: 1, title: "Chapter 2 Risk Analysis", page: 2 },
    ]);
  });

  it("drops a running header but keeps the larger chapter title", () => {
    const pages = Array.from({ length: 4 }, (_, index) => index + 1).map(
      (pageNumber) =>
        page(pageNumber, [
          item("Chapter 1 Capital Budgeting", 30, 12),
          ...Array.from({ length: 5 }, (_, index) =>
            item(BODY, 300 + index * 14, 10),
          ),
        ]),
    );
    pages[0].items.push(item("Chapter 1 Capital Budgeting", 200, 18, true));
    expect(buildOutline(pages)).toEqual([
      { level: 1, title: "Chapter 1 Capital Budgeting", page: 1 },
    ]);
  });

  it("keeps a repeated section heading that has no larger twin", () => {
    const pages = [1, 2, 3].map((pageNumber) =>
      page(pageNumber, [
        item("Exercises", 30, 12),
        ...Array.from({ length: 5 }, (_, index) =>
          item(BODY, 300 + index * 14, 10),
        ),
      ]),
    );
    expect(
      buildOutline(pages).filter((entry) => entry.title === "Exercises"),
    ).toHaveLength(3);
  });

  it("returns nothing when there is no body text", () => {
    expect(detectHeadings([page(1, [])])).toEqual([]);
    expect(bodyFontSize([page(1, [])])).toBe(0);
  });
});
