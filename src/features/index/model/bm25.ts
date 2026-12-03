import MiniSearch from "minisearch";
import type { Chunk } from "./types";

/** Alphanumeric runs only: `194C` survives whole, and nothing is stemmed. */
const TOKEN_PATTERN = /[a-z0-9]+/g;

/**
 * Function words removed from queries. `as` is deliberately absent: it is half
 * of the `AS 19` identifier family, and dropping it turns a standard lookup
 * into a bare number match.
 */
const STOPWORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "at",
  "be",
  "been",
  "by",
  "for",
  "from",
  "had",
  "has",
  "have",
  "if",
  "in",
  "into",
  "is",
  "it",
  "its",
  "of",
  "on",
  "or",
  "such",
  "than",
  "that",
  "the",
  "their",
  "then",
  "there",
  "these",
  "they",
  "this",
  "those",
  "to",
  "was",
  "were",
  "what",
  "when",
  "where",
  "which",
  "will",
  "with",
]);

export type SearchHit = {
  id: string;
  score: number;
};

export function tokenize(text: string): string[] {
  return text.toLowerCase().match(TOKEN_PATTERN) ?? [];
}

function queryToken(term: string): string | null {
  return STOPWORDS.has(term) ? null : term;
}

const SEARCH_OPTIONS = {
  boost: { text: 1, sectionPath: 1.5 },
  prefix: (term: string) => term.length >= 3,
  fuzzy: false,
  combineWith: "OR" as const,
};

export function buildIndex(chunks: readonly Chunk[]): MiniSearch<Chunk> {
  const index = new MiniSearch<Chunk>({
    // Identifiers are a separate exact-match index (see `rank`), so indexing
    // them here would let a pinned chunk look like a lexical hit as well.
    fields: ["text", "sectionPath"],
    idField: "id",
    extractField: (chunk, field) => {
      if (field === "id") return chunk.id;
      if (field === "text") return chunk.text;
      return chunk.sectionPath.join(" ");
    },
    tokenize,
    processTerm: (term) => term,
  });
  index.addAll([...chunks]);
  return index;
}

export function search(
  index: MiniSearch<Chunk>,
  query: string,
  limit = 20,
): SearchHit[] {
  if (!query.trim()) return [];
  const hits = index.search(query, {
    ...SEARCH_OPTIONS,
    processTerm: queryToken,
  });
  return hits
    .map((hit) => ({ id: String(hit.id), score: hit.score }))
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
    .slice(0, limit);
}
