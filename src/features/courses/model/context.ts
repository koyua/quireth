import type { RankedChunk } from "../../index/model/rank";
import { splitSentences } from "../../index/model/text";

/**
 * A ranked chunk carries `docId`, but a prompt needs the name the learner
 * sees. The map is filled at ingest and refreshed whenever a course index is
 * built, so citations stay readable after a restart.
 */
const docNames = new Map<string, string>();

export function rememberDocName(docId: string, name: string): void {
  docNames.set(docId, name);
}

export function docNameFor(docId: string): string {
  return docNames.get(docId) ?? docId;
}

const BLOCK_SEPARATOR = "\n\n";
const ELLIPSIS = "…";

/**
 * `[2] Chapter 1.pdf — Capital Budgeting › Cash flows (pp. 4-5)`.
 *
 * The number is the chunk's position in the retrieval, which is what a model
 * cites back; the name and page range are what a learner can verify.
 */
export function citationFor(chunk: RankedChunk, position: number): string {
  const pages =
    chunk.pageFrom === chunk.pageTo
      ? `p. ${chunk.pageFrom}`
      : `pp. ${chunk.pageFrom}-${chunk.pageTo}`;
  const section =
    chunk.sectionPath.length > 0 ? ` — ${chunk.sectionPath.join(" › ")}` : "";
  return `[${position}] ${docNameFor(chunk.docId)}${section} (${pages})`;
}

/**
 * Longest prefix of `text` that ends on a paragraph boundary, falling back to
 * a sentence boundary. A citation must never point at half a sentence, so a
 * single sentence larger than the budget yields an empty string: the caller
 * drops the chunk rather than quoting it broken.
 */
export function truncateAtBoundary(text: string, maxChars: number): string {
  if (maxChars <= 0) return "";
  if (text.length <= maxChars) return text;

  const paragraphs = text
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
  if (paragraphs.length > 1) {
    let kept = "";
    for (const paragraph of paragraphs) {
      const next = kept ? `${kept}${BLOCK_SEPARATOR}${paragraph}` : paragraph;
      if (next.length > maxChars) break;
      kept = next;
    }
    if (kept) return kept;
  }

  const sentences = splitSentences(paragraphs[0] ?? text);
  let kept = "";
  for (const sentence of sentences) {
    const next = kept ? `${kept} ${sentence}` : sentence;
    if (next.length > maxChars) break;
    kept = next;
  }
  return kept;
}

/**
 * Render retrieved chunks as one compact block per citation, in rank order.
 * The budget is a hard cap: a chunk is truncated on a paragraph or sentence
 * boundary, and if not even one whole sentence fits it is skipped entirely.
 */
export function contextFor(
  retrieval: RankedChunk[],
  budgetChars: number,
): string {
  if (budgetChars <= 0) return "";
  const blocks: string[] = [];
  let used = 0;

  for (const chunk of retrieval) {
    if (!chunk.text.trim()) continue;
    const separator = blocks.length === 0 ? 0 : BLOCK_SEPARATOR.length;
    const header = citationFor(chunk, blocks.length + 1);
    // One newline separates the citation line from the quoted text.
    const room = budgetChars - used - separator - header.length - 1;
    if (room <= 0) continue;

    const complete = chunk.text.length <= room;
    const body = complete
      ? chunk.text
      : truncateAtBoundary(chunk.text, room - ELLIPSIS.length);
    if (!body) continue;

    const block = `${header}\n${body}${complete ? "" : ELLIPSIS}`;
    blocks.push(block);
    used += separator + block.length;
  }
  return blocks.join(BLOCK_SEPARATOR);
}
