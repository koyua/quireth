import type MiniSearch from "minisearch";
import { buildIndex } from "../../index/model/bm25";
import { chunkPages } from "../../index/model/chunk";
import { buildOutline } from "../../index/model/outline";
import { rank, type RankedChunk } from "../../index/model/rank";
import type { Chunk, PageText } from "../../index/model/types";
import { rememberDocName } from "./context";
import { extractPdf, readPdfFile } from "./extract";
import { addDoc, courseChunks, listDocs, putExtraction } from "./store";
import type { DocMeta } from "./types";

/** The prompt builder imports the whole pipeline surface from this module. */
export { contextFor } from "./context";

/**
 * A page carrying fewer non-whitespace characters than this is treated as
 * scanned or blank, matching the chunker's sparse-page rule.
 */
export const EMPTY_PAGE_CHARS = 40;

export type IngestStage = "read" | "extract" | "outline" | "chunks" | "store";

export type IngestProgress = (
  stage: IngestStage,
  done: number,
  total: number,
) => void;

export type IngestInput = {
  courseId: string;
  path: string;
  name: string;
  onProgress?: IngestProgress;
};

export type CourseIndex = {
  courseId: string;
  chunks: Chunk[];
  index: MiniSearch<Chunk>;
  builtAt: number;
};

const DEFAULT_RETRIEVAL_LIMIT = 20;

/** Scanned or blank pages, in document order. */
export function emptyPageNumbers(pages: PageText[]): number[] {
  const empty: number[] = [];
  for (const page of pages) {
    const chars = page.items.reduce(
      (total, item) => total + item.text.replace(/\s+/g, "").length,
      0,
    );
    if (chars < EMPTY_PAGE_CHARS) empty.push(page.page);
  }
  return empty;
}

/**
 * Extract one PDF and make it retrievable. A doc already stored at the same
 * path keeps its id and is re-extracted in place, so retrying a failed ingest
 * neither duplicates the doc nor orphans chunks that reference it.
 *
 * The doc row is written before the chunks because chunk ids embed the doc id;
 * if chunking fails, `courseChunks` skips the extraction-less doc and the next
 * ingest of the same path fills it in.
 */
export async function ingestDocument(input: IngestInput): Promise<DocMeta> {
  const { courseId, path, name, onProgress } = input;
  const fileName =
    name.trim() || path.split(/[\\/]/).pop() || "Untitled document";

  onProgress?.("read", 0, 1);
  const bytes = await readPdfFile(path);
  onProgress?.("read", 1, 1);

  const pages = await extractPdf(bytes, (done, total) =>
    onProgress?.("extract", done, total),
  );
  const emptyPages = emptyPageNumbers(pages);

  onProgress?.("outline", 0, 1);
  const outline = buildOutline(pages);
  onProgress?.("outline", 1, 1);

  const existing = (await listDocs(courseId)).find((doc) => doc.path === path);
  const doc: DocMeta = existing
    ? { ...existing, name: fileName, pages: pages.length, emptyPages }
    : await addDoc({
        courseId,
        name: fileName,
        path,
        pages: pages.length,
        emptyPages,
      });
  rememberDocName(doc.id, doc.name);

  onProgress?.("chunks", 0, 1);
  const chunks = chunkPages(pages, outline, doc.id);
  onProgress?.("chunks", 1, 1);

  onProgress?.("store", 0, 1);
  await putExtraction({
    docId: doc.id,
    pages,
    chunks,
    extractedAt: Date.now(),
  });
  // A cached index still holds the previous extraction's chunks.
  invalidateCourseIndex(courseId);
  onProgress?.("store", 1, 1);
  return doc;
}

const courseIndexes = new Map<string, CourseIndex>();

/**
 * Build (or return) the search index for a course. The corpus is small enough
 * to keep in memory; the cache is dropped explicitly when a doc changes, never
 * on a timer.
 */
export async function buildCourseIndex(
  courseId: string,
): Promise<CourseIndex> {
  const cached = courseIndexes.get(courseId);
  if (cached) return cached;

  for (const doc of await listDocs(courseId)) {
    rememberDocName(doc.id, doc.name);
  }
  const chunks = (await courseChunks(courseId)).flatMap(
    (group) => group.chunks,
  );
  const built: CourseIndex = {
    courseId,
    chunks,
    index: buildIndex(chunks),
    builtAt: Date.now(),
  };
  courseIndexes.set(courseId, built);
  return built;
}

/** Escape hatch for callers that changed a doc without going through ingest. */
export function invalidateCourseIndex(courseId: string): void {
  courseIndexes.delete(courseId);
}

/** The one retrieval call the prompt builder makes. */
export async function retrieveFor(
  courseId: string,
  query: string,
  limit = DEFAULT_RETRIEVAL_LIMIT,
): Promise<RankedChunk[]> {
  const { index, chunks } = await buildCourseIndex(courseId);
  return rank(query, index, chunks, limit);
}
