import type { Chunk, PageText } from "../../index/model/types";

/**
 * A course is a folder of the learner's own material plus the lessons and
 * practice generated from it. It is not a workspace: there is no git, no pane
 * layout and no terminal, so everything here is content.
 */
export type Course = {
  id: string;
  name: string;
  examTarget: string;
  createdAt: number;
  lastOpenedAt: number;
};

export type DocMeta = {
  id: string;
  courseId: string;
  /** File name as the learner sees it. */
  name: string;
  /** Absolute path on disk. quireth reads it, never moves it. */
  path: string;
  pages: number;
  /** Scanned pages routed to OCR, or pages that yielded no text at all. */
  emptyPages: number[];
  addedAt: number;
};

/**
 * The parse result is cached because extraction costs 8-15 seconds on a real
 * CA textbook and the learner opens the same chapter many times. Everything
 * here is derived, so it can be thrown away and rebuilt from the PDF.
 */
export type Extraction = {
  docId: string;
  pages: PageText[];
  chunks: Chunk[];
  extractedAt: number;
};
