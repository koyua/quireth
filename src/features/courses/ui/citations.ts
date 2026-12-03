import type { Chunk } from "../../index/model/types";
import type { Lesson } from "../../lesson/model/schema";
import type { DocMeta } from "../model/types";

/**
 * One source as the reader sees it. Lesson blocks carry `SourceRef`; retrieved
 * chunks carry the same doc/page pair but come from the index, so both screens
 * speak this shape instead of importing each other's models.
 */
export type Citation = {
  docId: string;
  docName: string;
  page: number;
  quote?: string;
};

export const MISSING_DOC_NAME = "Document no longer in this course";

function docNameOf(docs: readonly DocMeta[], docId: string): string {
  return docs.find((doc) => doc.id === docId)?.name ?? MISSING_DOC_NAME;
}

/** Collapse whitespace and cut at a word boundary where one is close by. */
export function briefQuote(text: string, limit = 180): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= limit) return clean;
  const cut = clean.slice(0, limit - 1);
  const lastSpace = cut.lastIndexOf(" ");
  const body = lastSpace > limit * 0.6 ? cut.slice(0, lastSpace) : cut;
  return `${body.trimEnd()}…`;
}

function key(citation: Pick<Citation, "docId" | "page">): string {
  return `${citation.docId}\u0000${citation.page}`;
}

/**
 * Every page a lesson block was built from, in first-use order. A page cited by
 * six blocks is one source, not six.
 */
export function citationsFromLesson(
  lesson: Lesson,
  docs: readonly DocMeta[],
): Citation[] {
  const seen = new Set<string>();
  const citations: Citation[] = [];
  for (const section of lesson.sections) {
    for (const block of section.blocks) {
      const source = block.cite;
      const identity = key(source);
      if (seen.has(identity)) continue;
      seen.add(identity);
      citations.push({
        docId: source.docId,
        docName: docNameOf(docs, source.docId),
        page: source.page,
        quote: source.quote,
      });
    }
  }
  return citations;
}

type CitableChunk = Pick<Chunk, "docId" | "pageFrom" | "text">;

/** Retrieval hits in rank order, one row per document page. */
export function citationsFromChunks(
  chunks: readonly CitableChunk[],
  docs: readonly DocMeta[],
): Citation[] {
  const seen = new Set<string>();
  const citations: Citation[] = [];
  for (const chunk of chunks) {
    const citation: Citation = {
      docId: chunk.docId,
      docName: docNameOf(docs, chunk.docId),
      page: chunk.pageFrom,
      quote: briefQuote(chunk.text),
    };
    const identity = key(citation);
    if (seen.has(identity)) continue;
    seen.add(identity);
    citations.push(citation);
  }
  return citations;
}
