/** A positioned text run from a PDF page, measured in PDF points. */
export type PageItem = {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
  bold: boolean;
};

/** One page of positioned text. `page` is 1-based so citations read naturally. */
export type PageText = {
  page: number;
  items: PageItem[];
  width: number;
  height: number;
};

export type ChunkKind = "prose" | "list" | "table" | "figure" | "formula";

/**
 * The retrieval unit. `sectionPath` is the chain of heading titles, not a
 * flattened string, because the reader shows it as breadcrumbs and the lesson
 * planner groups by it.
 */
export type Chunk = {
  id: string;
  docId: string;
  sectionPath: string[];
  pageFrom: number;
  pageTo: number;
  text: string;
  kind: ChunkKind;
  identifiers: string[];
};

export type OutlineEntry = {
  level: 1 | 2 | 3;
  title: string;
  page: number;
};
