import type { GradeResult, SourceRef } from "./types";

/**
 * Citation checks are mechanical on purpose. The marker judges whether a point
 * is made; the app can still catch a provision the sources never mention, and
 * a scheme that asked for a reference the answer never gave.
 */

type Provision = {
  /** The claim as the learner wrote it, for the issue string. */
  label: string;
  /** Case, spacing and bracket-normalised form used for comparison. */
  canonical: string;
};

const PROVISION_PATTERN =
  /\b(Ind[\s-]?AS|AS|SA|[Ss]ection|[Ss]ec\.|[Rr]ule|[Rr]egulation|[Cc]lause|[Aa]rticle)\s*(\d+[A-Za-z]?(?:\([0-9A-Za-z]+\))*)/g;

const CITATION_DEMAND =
  /\b(cite|cited|citation|quote|quoted|reference|authority)\b/i;

function canonical(text: string): string {
  return text
    .toLowerCase()
    .replace(/\bind\s*-\s*as\b/g, "ind as")
    .replace(/\s*\(\s*/g, "(")
    .replace(/\s*\)\s*/g, ")")
    .replace(/\s+/g, " ")
    .trim();
}

/** Numbered provisions the answer asserts, de-duplicated by canonical form. */
function provisionsIn(text: string): Provision[] {
  const seen = new Set<string>();
  const provisions: Provision[] = [];
  for (const match of text.matchAll(PROVISION_PATTERN)) {
    const label = match[0].replace(/\s+/g, " ").trim();
    const key = canonical(label);
    if (seen.has(key)) continue;
    seen.add(key);
    provisions.push({ label, canonical: key });
  }
  return provisions;
}

function sourceText(source: SourceRef): string {
  return canonical([source.doc, source.excerpt ?? ""].join(" "));
}

function sourceHas(source: SourceRef, provision: Provision): boolean {
  return sourceText(source).includes(provision.canonical);
}

function sourceNamedIn(answer: string, source: SourceRef): boolean {
  const text = answer.toLowerCase();
  const doc = source.doc.toLowerCase();
  if (text.includes(doc)) return true;
  const stem = doc.replace(/\.[a-z0-9]+$/, "").replace(/[-_]+/g, " ").trim();
  return stem.length >= 4 && text.includes(stem);
}

function hasAnyCitation(answer: string, sources: readonly SourceRef[]): boolean {
  if (provisionsIn(answer).length > 0) return true;
  return sources.some((source) => sourceNamedIn(answer, source));
}

function brief(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length <= 90 ? clean : `${clean.slice(0, 89)}…`;
}

/**
 * Issues a strict examiner would raise about sourcing:
 * - a Section/Rule/AS/Ind AS the answer asserts that no cited source contains;
 * - a scheme point that demands a citation, with an answer that cites nothing.
 * Awarded marks are untouched: this is evidence, not a re-grade.
 */
export function checkCitations(
  result: GradeResult,
  answer: string,
  sources: readonly SourceRef[],
): string[] {
  const issues: string[] = [];
  for (const provision of provisionsIn(answer)) {
    if (!sources.some((source) => sourceHas(source, provision))) {
      issues.push(
        `The answer asserts ${provision.label}, but no cited source contains it.`,
      );
    }
  }
  if (!hasAnyCitation(answer, sources)) {
    for (const point of result.missedPoints) {
      if (!CITATION_DEMAND.test(point)) continue;
      issues.push(
        `The scheme requires a citation for "${brief(point)}", but the answer cites no source.`,
      );
    }
  }
  return [...new Set(issues)];
}
