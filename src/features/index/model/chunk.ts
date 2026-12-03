import type { Chunk, OutlineEntry, PageText } from "./types";
import { extractIdentifiers } from "./identifiers";
import { detectHeadings } from "./outline";
import { layoutBlocks } from "./layout";
import { buildTextDrafts, clean, hashText, splitSentences } from "./text";
import type { Sentence } from "./text";

function chunkId(
  docId: string,
  pageFrom: number,
  ordinal: number,
  text: string,
): string {
  return `${docId}:${pageFrom}:${ordinal}:${hashText(text)}`;
}

function resolveOutlineEntry(
  outline: OutlineEntry[],
  from: number,
  block: { page: number; title: string; level: 1 | 2 | 3 },
): { entry: OutlineEntry; next: number } {
  for (let index = from; index < outline.length; index += 1) {
    const candidate = outline[index];
    if (candidate.page > block.page) break;
    if (
      candidate.page === block.page &&
      clean(candidate.title).toLowerCase() === clean(block.title).toLowerCase()
    ) {
      return { entry: candidate, next: index + 1 };
    }
  }
  return {
    entry: { level: block.level, title: block.title, page: block.page },
    next: from,
  };
}

function identifiersFor(body: string, section: OutlineEntry[]): string[] {
  const identifiers = new Set(extractIdentifiers(body).identifiers);
  for (const entry of section) {
    for (const identifier of extractIdentifiers(entry.title).identifiers) {
      identifiers.add(identifier);
    }
  }
  return [...identifiers];
}

/**
 * Split positioned pages into retrieval chunks.
 *
 * `outline` names headings; geometry comes from the pages themselves. The
 * outline is matched back by page and title so a caller-edited outline controls
 * section names without moving boundaries.
 */
export function chunkPages(
  pages: PageText[],
  outline: OutlineEntry[],
  docId: string,
): Chunk[] {
  const documentId = docId.trim() || "document";
  const blocks = layoutBlocks(pages, detectHeadings(pages));
  const chunks: Chunk[] = [];
  const path: OutlineEntry[] = [];
  const pending: Sentence[] = [];
  let headingIndex = 0;

  const emit = (
    text: string,
    kind: Chunk["kind"],
    pageFrom: number,
    pageTo: number,
    section: OutlineEntry[],
  ) => {
    const body = text.trim();
    if (!body && kind !== "figure") return;
    chunks.push({
      id: chunkId(documentId, pageFrom, chunks.length, body),
      docId: documentId,
      sectionPath: section.map((entry) => entry.title),
      pageFrom,
      pageTo,
      text: body,
      kind,
      identifiers: identifiersFor(body, section),
    });
  };

  const flush = () => {
    if (pending.length === 0) return;
    for (const draft of buildTextDrafts(pending)) {
      emit(draft.text, draft.kind, draft.pageFrom, draft.pageTo, path);
    }
    pending.length = 0;
  };

  for (const block of blocks) {
    if (block.t === "table") {
      flush();
      emit(block.text, "table", block.pageFrom, block.pageTo, path);
      continue;
    }

    if (block.t === "figure") {
      flush();
      // A figure page carries no body text but still needs a citable chunk.
      emit(block.text, "figure", block.page, block.page, path);
      continue;
    }

    if (block.t === "heading") {
      flush();
      const resolved = resolveOutlineEntry(outline, headingIndex, block);
      headingIndex = resolved.next;
      while (
        path.length > 0 &&
        path[path.length - 1].level >= resolved.entry.level
      ) {
        path.pop();
      }
      path.push(resolved.entry);
      continue;
    }

    for (const text of splitSentences(block.text)) {
      pending.push({ text, page: block.page, listish: block.listish });
    }
  }
  flush();
  return chunks;
}
