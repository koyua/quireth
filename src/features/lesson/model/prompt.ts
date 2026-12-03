import { z } from "zod";
import { LessonSchema } from "./schema";

export type LessonSource = {
  /** Stable within a course; this is what `cite.docId` must name. */
  docId: string;
  /** Human label: filename, chapter, or URL. */
  label: string;
  /** The pages or passage the lesson may draw on. */
  excerpt?: string;
};

export type LessonPromptInput = {
  subject: string;
  examTarget: string;
  topic: string;
  minutes?: number;
  sources: readonly LessonSource[];
};

/**
 * The JSON Schema embedded in the generation prompt. It is derived from the
 * same zod schema that validates the reply, so the contract the model is shown
 * and the contract `parseLesson` enforces cannot drift apart.
 */
export function lessonJsonContract(): z.core.JSONSchema.BaseSchema {
  return z.toJSONSchema(LessonSchema, { io: "input" });
}

/**
 * One tight instruction block. The degradation ladder lives outside this
 * prompt: this asks for the best case, and the caller re-asks or downgrades
 * when the reply does not parse.
 */
export function lessonPrompt(input: LessonPromptInput): string {
  const minutes = input.minutes ?? 8;
  const sources = input.sources
    .map(
      (source) =>
        `- docId "${source.docId}" — ${source.label}${
          source.excerpt ? `\n  passage: ${source.excerpt}` : ""
        }`,
    )
    .join("\n");

  return [
    "Write one quireth lesson: a short, source-grounded reading for an Indian professional exam.",
    "",
    `Subject: ${input.subject}`,
    `Exam: ${input.examTarget}`,
    `Topic: ${input.topic}`,
    `Reading time: about ${minutes} minutes`,
    "",
    "Sources (cite these, by docId):",
    sources,
    "",
    "Rules:",
    "1. Return one JSON object and nothing else: no prose, no fences, no comments.",
    '2. Follow the schema exactly: every block has a "kind" and a "cite".',
    '3. "cite.docId" must be one of the sources above, and "page" is the page the block came from. Put the covered text in "quote" whenever you can.',
    '4. Prose lives in spans. Use { "kind": "text" }, { "kind": "emphasis" }, and { "kind": "math" } for inline TeX written without $ delimiters. Use { "kind": "term" } the first time a technical term appears, with a one-sentence definition and its own source.',
    "5. No HTML and no markdown anywhere. No string in this document is markup.",
    "6. Keep each prose block under 120 words. Split a long explanation into several blocks, each with its own citation.",
    '7. A check is a question, not its answer key. "why" is the explanation shown after answering; it is optional and never the place for the answer itself.',
    '8. Include a figure only when the source supplies every number it needs, and always give it "alt" text.',
    "9. Never invent a page, a quote, or a definition. If the sources do not support a claim, leave it out.",
    "10. Copy subject, examTarget and estimatedMinutes from the brief above; give the lesson a short slug id.",
    "",
    "JSON Schema:",
    JSON.stringify(lessonJsonContract(), null, 2),
    "",
    "Return the lesson JSON now.",
  ].join("\n");
}
