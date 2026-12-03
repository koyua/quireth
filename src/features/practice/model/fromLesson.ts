import type { CheckSpec, Lesson, Span } from "../../lesson/model/schema";
import type { MarkingPoint, Question, SourceRef } from "./types";

/**
 * The bridge from a finished lesson to something you can be examined on.
 *
 * A lesson's checks are mostly recognition — pick the option, fill the blank —
 * and those belong beside the prose they test. Only `short` checks carry a
 * rubric, and a rubric is exactly what blank-page marking needs: payable points
 * with marks attached. So those, and only those, become practice questions.
 * Turning an MCQ into a written-answer question would be inventing an exam.
 */

/** Lesson spans are structured; a marking point is a sentence. */
export function spanText(span: Span): string {
  switch (span.kind) {
    case "text":
      return span.text;
    case "term":
      return span.term;
    case "math":
      return span.latex;
    case "emphasis":
      return span.spans.map(spanText).join("");
  }
}

export function spansText(spans: readonly Span[]): string {
  return spans.map(spanText).join("");
}

/** A lesson cites `{docId, page, quote}`; practice wants `{id, doc, page, excerpt}`. */
function toSourceRef(
  ref: { docId: string; page: number; quote?: string },
  docName: (docId: string) => string,
): SourceRef {
  return {
    id: ref.docId,
    doc: docName(ref.docId),
    page: ref.page,
    excerpt: ref.quote,
  };
}

/**
 * `docName` maps a document id to the file name the learner recognises. Without
 * one, the id is used — uglier, but never a lie about where the text came from.
 */
export function questionsFromLesson(
  lesson: Lesson,
  docName: (docId: string) => string = (docId) => docId,
): Question[] {
  const questions: Question[] = [];

  lesson.sections.forEach((section, sectionIndex) => {
    section.blocks.forEach((block, blockIndex) => {
      if (block.kind !== "check") return;
      const check: CheckSpec = block.check;
      if (check.kind !== "short") return;

      const markingPoints: MarkingPoint[] = check.rubric.points.map((point) => ({
        id: point.id,
        text: point.text,
        marks: point.marks,
        // The lesson schema has no notion of a pass-critical point, so nothing
        // is marked required. Inventing one would cap a verdict on a guess.
        required: false,
      }));

      questions.push({
        id: `${lesson.id}:${sectionIndex}:${blockIndex}`,
        prompt: check.prompt,
        marks: check.rubric.maxMarks,
        markingPoints,
        cites: [toSourceRef(block.cite, docName)],
      });
    });
  });

  return questions;
}

/** Everything the learner could be asked from this lesson, in reading order. */
export function countShortChecks(lesson: Lesson): number {
  return lesson.sections.reduce(
    (total, section) =>
      total +
      section.blocks.filter(
        (block) => block.kind === "check" && block.check.kind === "short",
      ).length,
    0,
  );
}
