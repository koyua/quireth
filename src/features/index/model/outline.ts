import type { OutlineEntry, PageItem, PageText } from "./types";

/** A heading with the geometry chunking needs to place its boundary. */
export type HeadingSpan = OutlineEntry & {
  y: number;
  fontSize: number;
};

/** A heading must clear the body size by this ratio. */
export const HEADING_RATIO = 1.12;

export function roundFontSize(size: number): number {
  return Math.round(size * 2) / 2;
}

/**
 * Body size is the rounded size carrying the most characters, not the size
 * carrying the most items: a page of one-line headings must not outvote a page
 * of prose.
 */
export function bodyFontSize(pages: PageText[]): number {
  const weights = new Map<number, number>();
  for (const page of pages) {
    for (const item of page.items) {
      const chars = item.text.replace(/\s+/g, "").length;
      if (chars === 0 || !(item.fontSize > 0)) continue;
      const size = roundFontSize(item.fontSize);
      weights.set(size, (weights.get(size) ?? 0) + chars);
    }
  }

  let body = 0;
  let best = 0;
  for (const [size, weight] of weights) {
    if (weight > best || (weight === best && size > body)) {
      body = size;
      best = weight;
    }
  }
  return body;
}

function headingTitle(item: PageItem, ratio: number): string | null {
  const title = item.text.replace(/\s+/g, " ").trim();
  if (title.length < 2 || title.length > 120) return null;
  if (/^[\d\s.,;:–—-]+$/.test(title)) return null;
  // A full sentence is prose even when the whole line is bold.
  if (title.endsWith(".")) return null;
  // Bold captions sit at body size often enough to need an explicit exclusion.
  if (
    ratio < HEADING_RATIO &&
    /^(?:figure|table|exhibit)\s+[0-9IVX]+/i.test(title)
  ) {
    return null;
  }
  return title;
}

/**
 * Running headers repeat a chapter title at the top or bottom of consecutive
 * pages at the same size. Dropping only the header-zone occurrences keeps the
 * real chapter title, which is larger and sits in the body.
 */
function dropRunningHeaders(
  candidates: HeadingSpan[],
  pages: PageText[],
): HeadingSpan[] {
  const heights = new Map(pages.map((page) => [page.page, page.height]));
  const inZone = (entry: HeadingSpan) => {
    const height = heights.get(entry.page) ?? 0;
    return height > 0 && (entry.y <= height * 0.12 || entry.y >= height * 0.9);
  };

  const byTitleAndSize = new Map<string, HeadingSpan[]>();
  const largestByTitle = new Map<string, number>();
  for (const candidate of candidates) {
    const key = `${candidate.title.toLowerCase()}\0${candidate.fontSize}`;
    const list = byTitleAndSize.get(key) ?? [];
    list.push(candidate);
    byTitleAndSize.set(key, list);
    const title = candidate.title.toLowerCase();
    largestByTitle.set(
      title,
      Math.max(largestByTitle.get(title) ?? 0, candidate.fontSize),
    );
  }

  const running = new Set<string>();
  for (const [key, list] of byTitleAndSize) {
    if (list.length < 3) continue;
    const ordered = [...list].sort((a, b) => a.page - b.page);
    const title = ordered[0].title.toLowerCase();
    const size = ordered[0].fontSize;
    const duplicatesLargerHeading = size < (largestByTitle.get(title) ?? size);
    const pagesCovered = new Set(ordered.map((entry) => entry.page)).size;
    const spreadAcrossDocument =
      pagesCovered >= 5 && pagesCovered * 2 >= pages.length;

    let run = 1;
    for (let index = 1; index < ordered.length; index += 1) {
      const previous = ordered[index - 1];
      const current = ordered[index];
      if (
        current.page === previous.page + 1 &&
        inZone(previous) &&
        inZone(current)
      ) {
        run += 1;
      } else {
        run = 1;
      }
      if (run >= 3) {
        // A repeated "Exercises" heading is a real section heading; a repeated
        // chapter title has a larger twin on the chapter opener.
        if (duplicatesLargerHeading || spreadAcrossDocument) running.add(key);
        break;
      }
    }
  }

  if (running.size === 0) return candidates;
  return candidates.filter((candidate) => {
    const key = `${candidate.title.toLowerCase()}\0${candidate.fontSize}`;
    return !(running.has(key) && inZone(candidate));
  });
}

/**
 * Headings are lines that are larger than body text by {@link HEADING_RATIO},
 * or bold lines at body size (the common sub-heading case). Levels come from
 * descending size buckets, so the largest text in the document is level 1 even
 * when the document has only two heading sizes.
 */
export function detectHeadings(pages: PageText[]): HeadingSpan[] {
  const body = bodyFontSize(pages);
  if (body <= 0) return [];

  const candidates: HeadingSpan[] = [];
  const ordered = [...pages].sort((a, b) => a.page - b.page);
  for (const page of ordered) {
    for (const item of page.items) {
      const ratio = item.fontSize / body;
      const large = ratio >= HEADING_RATIO;
      const boldBody = item.bold && ratio >= 1;
      if (!large && !boldBody) continue;
      const title = headingTitle(item, ratio);
      if (!title) continue;
      candidates.push({
        level: 1,
        title,
        page: page.page,
        y: item.y,
        fontSize: roundFontSize(item.fontSize),
      });
    }
  }
  const kept = dropRunningHeaders(candidates, pages);
  if (kept.length === 0) return [];

  const sizes = [...new Set(kept.map((entry) => entry.fontSize))].sort(
    (a, b) => b - a,
  );
  const levelBySize = new Map<number, 1 | 2 | 3>();
  let level: 1 | 2 | 3 = 1;
  sizes.forEach((size, index) => {
    if (index > 0 && size < sizes[index - 1] * 0.94) {
      level = Math.min(3, level + 1) as 1 | 2 | 3;
    }
    levelBySize.set(size, level);
  });

  return kept
    .map((entry) => ({ ...entry, level: levelBySize.get(entry.fontSize) ?? 3 }))
    .sort((a, b) => a.page - b.page || a.y - b.y);
}

export function buildOutline(pages: PageText[]): OutlineEntry[] {
  return detectHeadings(pages).map(({ level, title, page }) => ({
    level,
    title,
    page,
  }));
}
