import type { DocMeta } from "../model/types";

/** Headline numbers for the course header. Counts only, never estimates. */
export type DocumentSummary = {
  documents: number;
  pages: number;
  emptyPages: number;
};

export function summarizeDocs(docs: readonly DocMeta[]): DocumentSummary {
  return docs.reduce<DocumentSummary>(
    (summary, doc) => ({
      documents: summary.documents + 1,
      pages: summary.pages + doc.pages,
      emptyPages: summary.emptyPages + doc.emptyPages.length,
    }),
    { documents: 0, pages: 0, emptyPages: 0 },
  );
}

const SCAN_MIN_EMPTY_PAGES = 3;

/**
 * A handful of blank pages is normal — a divider, a plate, a blank verso. A
 * fifth of the book with no text layer is not: that is a scan, and the fix is
 * OCR before the retrieval quality can be trusted.
 */
export function likelyScanned(
  doc: Pick<DocMeta, "pages" | "emptyPages">,
): boolean {
  if (doc.pages > 0 && doc.emptyPages.length === doc.pages) return true;
  const threshold = Math.max(
    SCAN_MIN_EMPTY_PAGES,
    Math.ceil(doc.pages * 0.2),
  );
  return doc.emptyPages.length >= threshold;
}

export function emptyPageNote(
  doc: Pick<DocMeta, "pages" | "emptyPages">,
): string | null {
  const count = doc.emptyPages.length;
  if (count === 0) return null;
  const pages = count === 1 ? "page" : "pages";
  if (likelyScanned(doc)) {
    return `${count} ${pages} have no text layer — this looks like a scanned book.`;
  }
  return `${count} ${pages} yielded no text.`;
}

/** A course takes its name from the first PDF, so it is readable immediately. */
export function courseNameFromFile(fileName: string): string {
  const base = fileName.split(/[\\/]/).pop() ?? fileName;
  const stem = base
    .replace(/\.pdf$/i, "")
    .replace(/[_-]+/g, " ")
    .trim();
  return stem || "Untitled course";
}

export function progressLabel(
  progress: { done: number; total: number } | null,
): string {
  if (!progress) return "Reading the PDF…";
  return `Reading page ${progress.done} of ${progress.total}`;
}
