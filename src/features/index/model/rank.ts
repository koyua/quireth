import type MiniSearch from "minisearch";
import type { Chunk } from "./types";
import { extractIdentifiers } from "./identifiers";
import { search } from "./bm25";

export type RankReason = "identifier" | "lexical" | "both";

export type RankedChunk = Chunk & {
  reason: RankReason;
};

/** Standard RRF constant: rank-only, so BM25 and future dense scores need no tuning. */
export const RRF_K = 60;

const DEFAULT_LIMIT = 20;

type Entry = {
  chunk: Chunk;
  fused: number;
  pinned: boolean;
  lexical: boolean;
};

/**
 * Identifier names are hard constraints: a chunk carrying `section 194c` is
 * pinned above every lexical-only result, even when BM25 prefers another chunk.
 * Within each tier the merge is reciprocal rank fusion.
 */
export function rank(
  query: string,
  index: MiniSearch<Chunk>,
  chunks: readonly Chunk[],
  limit = DEFAULT_LIMIT,
): RankedChunk[] {
  const byId = new Map(chunks.map((chunk) => [chunk.id, chunk]));
  // Extract first: an explicitly named identifier is a hard filter, not a
  // signal the ranker may or may not notice.
  const wanted = new Set(extractIdentifiers(query).identifiers);
  const lexicalHits = search(index, query, limit);
  const pinned =
    wanted.size === 0
      ? []
      : chunks
          .map((chunk) => ({
            chunk,
            matches: chunk.identifiers.filter((identifier) =>
              wanted.has(identifier),
            ).length,
          }))
          .filter((entry) => entry.matches > 0)
          .sort(
            (a, b) =>
              b.matches - a.matches ||
              a.chunk.pageFrom - b.chunk.pageFrom ||
              a.chunk.id.localeCompare(b.chunk.id),
          )
          .map((entry) => entry.chunk);

  const entries = new Map<string, Entry>();
  const entryFor = (chunk: Chunk, isPinned: boolean, isLexical: boolean) => {
    let entry = entries.get(chunk.id);
    if (!entry) {
      entry = { chunk, fused: 0, pinned: false, lexical: false };
      entries.set(chunk.id, entry);
    }
    entry.pinned = entry.pinned || isPinned;
    entry.lexical = entry.lexical || isLexical;
    return entry;
  };

  pinned.forEach((chunk, position) => {
    entryFor(chunk, true, false).fused += 1 / (RRF_K + position + 1);
  });
  lexicalHits.forEach((hit, position) => {
    const chunk = byId.get(hit.id);
    if (!chunk) return;
    entryFor(chunk, false, true).fused += 1 / (RRF_K + position + 1);
  });

  return [...entries.values()]
    .sort(
      (a, b) =>
        Number(b.pinned) - Number(a.pinned) ||
        b.fused - a.fused ||
        a.chunk.pageFrom - b.chunk.pageFrom ||
        a.chunk.id.localeCompare(b.chunk.id),
    )
    .slice(0, limit)
    .map((entry) => ({
      ...entry.chunk,
      reason: entry.pinned
        ? entry.lexical
          ? "both"
          : "identifier"
        : "lexical",
    }));
}
