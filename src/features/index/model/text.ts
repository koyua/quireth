import type { ChunkKind } from "./types";

const MIN_WORDS = 250;
const MAX_WORDS = 450;
const TARGET_WORDS = 360;

export type Sentence = {
  text: string;
  page: number;
  listish: boolean;
};

export type TextDraft = {
  text: string;
  pageFrom: number;
  pageTo: number;
  kind: Extract<ChunkKind, "prose" | "list">;
};

export function clean(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

export function wordCount(text: string): number {
  return text ? text.split(/\s+/).filter(Boolean).length : 0;
}

export function hashText(text: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

const ABBREVIATIONS = new Set([
  "no",
  "nos",
  "sec",
  "secs",
  "s",
  "art",
  "arts",
  "cl",
  "clause",
  "rs",
  "mr",
  "mrs",
  "ms",
  "dr",
  "vs",
  "etc",
  "fig",
  "p",
  "pp",
  "e.g",
  "i.e",
]);

function endsWithAbbreviation(text: string): boolean {
  const match = /([A-Za-z.]+)\.$/.exec(text);
  return match !== null && ABBREVIATIONS.has(match[1].toLowerCase());
}

/**
 * Split at sentence-ending punctuation. `Sec. 194C` and `Rs. 500` survive as
 * one sentence because the split point follows a known abbreviation.
 */
export function splitSentences(text: string): string[] {
  const cleaned = clean(text);
  if (!cleaned) return [];
  const sentences: string[] = [];
  for (const part of cleaned.split(/(?<=[.!?])\s+(?=[A-Z0-9"'([])/)) {
    const previous = sentences[sentences.length - 1];
    if (previous !== undefined && endsWithAbbreviation(previous)) {
      sentences[sentences.length - 1] = `${previous} ${part}`;
    } else {
      sentences.push(part);
    }
  }
  return sentences;
}

/**
 * Pack sentences into 250-450 word drafts with a one-sentence overlap. A
 * single oversized sentence is emitted alone rather than split mid-sentence.
 */
export function buildTextDrafts(sentences: Sentence[]): TextDraft[] {
  const drafts: TextDraft[] = [];
  const total = sentences.reduce(
    (sum, sentence) => sum + wordCount(sentence.text),
    0,
  );
  if (total === 0) return drafts;

  const byTarget = Math.ceil(total / TARGET_WORDS);
  const maxParts = Math.max(1, Math.floor(total / MIN_WORDS));
  const parts = Math.max(1, Math.min(byTarget, maxParts));
  const target = Math.min(
    MAX_WORDS,
    Math.max(MIN_WORDS, Math.ceil(total / parts)),
  );

  let start = 0;
  while (start < sentences.length) {
    let end = start;
    let count = 0;
    while (end < sentences.length) {
      const next = wordCount(sentences[end].text);
      if (end > start && count + next > MAX_WORDS) break;
      count += next;
      end += 1;
      if (count >= target) break;
    }

    const sliceEnd = end;
    const remaining = sentences
      .slice(sliceEnd)
      .reduce((sum, sentence) => sum + wordCount(sentence.text), 0);
    // Absorb a short tail rather than emitting a 30-word final chunk.
    if (end < sentences.length && count + remaining <= MAX_WORDS) {
      end = sentences.length;
    }

    const slice = sentences.slice(start, end);
    const listish =
      slice.filter((sentence) => sentence.listish).length * 5 >=
      slice.length * 3;
    drafts.push({
      text: slice.map((sentence) => sentence.text).join(" "),
      pageFrom: slice[0].page,
      pageTo: slice[slice.length - 1].page,
      kind: listish ? "list" : "prose",
    });
    if (end >= sentences.length) break;
    start = end - 1 > start ? end - 1 : end;
  }
  return drafts;
}
