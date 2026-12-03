import type { PageText } from "./types";
import type { HeadingSpan } from "./outline";
import { clean } from "./text";

const SPARSE_PAGE_CHARS = 40;
const MIN_TABLE_ROWS = 3;
const NUMERIC_CELL = /^[₹$€£]?\(?-?[\d,]+(?:\.\d+)?%?\)?$/;
const LIST_START = /^(?:[-•*·▪◦]|\(?\d{1,3}[.)]|\(?[a-z][.)])\s+/;

type Cell = { text: string; x: number; width: number };

export type Row = {
  page: number;
  y: number;
  fontSize: number;
  cells: Cell[];
  text: string;
  tabular: boolean;
};

export type Block =
  | { t: "heading"; page: number; y: number; title: string; level: 1 | 2 | 3 }
  | { t: "text"; page: number; text: string; listish: boolean }
  | { t: "table"; pageFrom: number; pageTo: number; text: string }
  | { t: "figure"; page: number; text: string };

function isTabular(row: Row): boolean {
  if (row.cells.length < 2) return false;
  if (row.cells.some((cell) => !cell.text || cell.text.length > 80)) {
    return false;
  }
  let widestGap = 0;
  for (let index = 1; index < row.cells.length; index += 1) {
    const previous = row.cells[index - 1];
    const gap = row.cells[index].x - (previous.x + previous.width);
    if (gap > widestGap) widestGap = gap;
  }
  return widestGap >= 8;
}

/** Items sharing a baseline become one row; cells stay separate for tables. */
export function buildRows(page: PageText): Row[] {
  const items = page.items
    .filter((item) => item.text.trim().length > 0)
    .sort((a, b) => a.y - b.y || a.x - b.x);
  const rows: Row[] = [];

  for (const item of items) {
    const last = rows[rows.length - 1];
    const tolerance = Math.max(
      1,
      Math.max(item.fontSize, last?.fontSize ?? 0) * 0.4,
    );
    if (last && Math.abs(item.y - last.y) <= tolerance) {
      last.cells.push({ text: clean(item.text), x: item.x, width: item.width });
      last.fontSize = Math.max(last.fontSize, item.fontSize);
    } else {
      rows.push({
        page: page.page,
        y: item.y,
        fontSize: item.fontSize,
        cells: [{ text: clean(item.text), x: item.x, width: item.width }],
        text: "",
        tabular: false,
      });
    }
  }

  for (const row of rows) {
    row.cells.sort((a, b) => a.x - b.x);
    row.text = row.cells.map((cell) => cell.text).join(" ");
    row.tabular = isTabular(row);
  }
  return rows;
}

function looksLikeTable(rows: Row[]): boolean {
  const cells = rows.flatMap((row) => row.cells);
  if (cells.filter((cell) => NUMERIC_CELL.test(cell.text)).length >= 2) {
    return true;
  }
  const counts = rows.map((row) => row.cells.length);
  const minimum = Math.min(...counts);
  return minimum >= 3 && Math.max(...counts) - minimum <= 1;
}

/**
 * A table is a run of rows with visible cell gaps. Numbers are the strongest
 * signal; a text-only grid qualifies when its column count stays consistent.
 */
export function detectTableRanges(
  rows: Row[],
): Array<{ from: number; to: number }> {
  const ranges: Array<{ from: number; to: number }> = [];
  let index = 0;
  while (index < rows.length) {
    if (!rows[index].tabular) {
      index += 1;
      continue;
    }
    let end = index;
    while (end + 1 < rows.length && rows[end + 1].tabular) end += 1;
    if (
      end - index + 1 >= MIN_TABLE_ROWS &&
      looksLikeTable(rows.slice(index, end + 1))
    ) {
      ranges.push({ from: index, to: end });
    }
    index = end + 1;
  }
  return ranges;
}

function tableText(rows: Row[]): string {
  return rows
    .map((row) => row.cells.map((cell) => cell.text).join(" | "))
    .join("\n");
}

/**
 * Turn pages into an ordered block stream. Heading boundaries are carried as
 * heading blocks, so the chunker never has to guess where a section starts.
 */
export function layoutBlocks(
  pages: PageText[],
  headings: HeadingSpan[],
): Block[] {
  const byPage = new Map<number, HeadingSpan[]>();
  for (const heading of headings) {
    const list = byPage.get(heading.page) ?? [];
    list.push(heading);
    byPage.set(heading.page, list);
  }

  const blocks: Block[] = [];
  let lastText: { y: number } | null = null;

  for (const page of [...pages].sort((a, b) => a.page - b.page)) {
    const rows = buildRows(page);
    const ranges = detectTableRanges(rows);
    const pageHeadings = byPage.get(page.page) ?? [];
    const chars = page.items.reduce(
      (total, item) => total + item.text.replace(/\s+/g, "").length,
      0,
    );

    if (chars < SPARSE_PAGE_CHARS && ranges.length === 0) {
      for (const heading of [...pageHeadings].sort((a, b) => a.y - b.y)) {
        blocks.push({
          t: "heading",
          page: page.page,
          y: heading.y,
          title: heading.title,
          level: heading.level,
        });
      }
      // Heading text already lives in the section path; the figure chunk only
      // needs a caption (often empty) and the page number for citation.
      const caption = clean(
        page.items
          .filter(
            (item) =>
              !pageHeadings.some(
                (heading) => Math.abs(heading.y - item.y) <= 2,
              ),
          )
          .map((item) => item.text)
          .join(" "),
      );
      blocks.push({ t: "figure", page: page.page, text: caption });
      lastText = null;
      continue;
    }

    let rowIndex = 0;
    while (rowIndex < rows.length) {
      const range = ranges.find((candidate) => candidate.from === rowIndex);
      if (range) {
        blocks.push({
          t: "table",
          pageFrom: page.page,
          pageTo: page.page,
          text: tableText(rows.slice(range.from, range.to + 1)),
        });
        lastText = null;
        rowIndex = range.to + 1;
        continue;
      }

      const row = rows[rowIndex];
      const heading = pageHeadings.find(
        (entry) => Math.abs(entry.y - row.y) <= 2,
      );
      if (heading) {
        blocks.push({
          t: "heading",
          page: page.page,
          y: row.y,
          title: heading.title,
          level: heading.level,
        });
        lastText = null;
      } else {
        const listish = LIST_START.test(row.text);
        const previous = blocks[blocks.length - 1];
        if (
          !listish &&
          previous?.t === "text" &&
          !previous.listish &&
          previous.page === page.page &&
          lastText !== null &&
          row.y - lastText.y <= Math.max(14, row.fontSize * 1.8)
        ) {
          previous.text = `${previous.text} ${row.text}`;
        } else {
          blocks.push({
            t: "text",
            page: page.page,
            text: row.text,
            listish,
          });
        }
        lastText = { y: row.y };
      }
      rowIndex += 1;
    }
  }
  return blocks;
}
