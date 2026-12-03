import { LessonSchema, type Block, type Lesson, type Span } from "./schema";

/** One thing that is wrong, with the exact place it is wrong in. */
export type LessonIssue = {
  readonly path: readonly PropertyKey[];
  readonly message: string;
};

/**
 * Every failure, not just the first. A generator re-asked with one error at a
 * time burns a request per mistake; with the whole list it can fix the lesson
 * in one pass, and a learner-facing log names the exact block that broke.
 */
export class LessonParseError extends Error {
  readonly issues: readonly LessonIssue[];

  constructor(issues: readonly LessonIssue[]) {
    super(formatIssues(issues));
    this.name = "LessonParseError";
    this.issues = issues;
  }
}

export type LessonParseResult =
  { ok: true; lesson: Lesson } | { ok: false; error: LessonParseError };

export function parseLesson(input: unknown): Lesson {
  const parsed = LessonSchema.safeParse(input);
  if (!parsed.success) throw new LessonParseError(parsed.error.issues);
  const issues = validateLesson(parsed.data);
  if (issues.length > 0) throw new LessonParseError(issues);
  return parsed.data;
}

export function safeParseLesson(input: unknown): LessonParseResult {
  try {
    return { ok: true, lesson: parseLesson(input) };
  } catch (error) {
    if (error instanceof LessonParseError) return { ok: false, error };
    throw error;
  }
}

function formatPath(path: readonly PropertyKey[]): string {
  if (path.length === 0) return "(root)";
  return path.reduce<string>((out, segment) => {
    if (typeof segment === "number") return `${out}[${segment}]`;
    return out.length === 0 ? String(segment) : `${out}.${String(segment)}`;
  }, "");
}

function formatIssues(issues: readonly LessonIssue[]): string {
  const heading = `Lesson does not match the schema (${issues.length} ${
    issues.length === 1 ? "issue" : "issues"
  }):`;
  const lines = issues.map(
    (issue) => `  - ${formatPath(issue.path)}: ${issue.message}`,
  );
  return `${heading}\n${lines.join("\n")}`;
}

/**
 * The rules a JSON Schema cannot state. Each one is about a relationship
 * between blocks rather than about one block's shape.
 */
function validateLesson(lesson: Lesson): LessonIssue[] {
  return [...termIssues(lesson), ...checkIssues(lesson)];
}

type TermSpan = Extract<Span, { kind: "term" }>;

/** A term may be glossed many times, but never with two different meanings. */
function termIssues(lesson: Lesson): LessonIssue[] {
  const issues: LessonIssue[] = [];
  const seen = new Map<string, string>();

  lesson.sections.forEach((section, sectionIndex) => {
    section.blocks.forEach((block, blockIndex) => {
      const path: PropertyKey[] = [
        "sections",
        sectionIndex,
        "blocks",
        blockIndex,
      ];
      eachTerm(blockSpans(block), (term) => {
        const key = term.term.trim().toLowerCase();
        const previous = seen.get(key);
        if (previous === undefined) {
          seen.set(key, term.definition);
          return;
        }
        if (previous !== term.definition) {
          issues.push({
            path,
            message: `Term "${term.term}" is glossed again with a different definition.`,
          });
        }
      });
    });
  });

  return issues;
}

function eachTerm(
  spans: readonly Span[],
  visit: (term: TermSpan) => void,
): void {
  for (const span of spans) {
    if (span.kind === "term") visit(span);
    else if (span.kind === "emphasis") eachTerm(span.spans, visit);
  }
}

function blockSpans(block: Block): Span[] {
  switch (block.kind) {
    case "prose":
    case "callout":
      return block.spans;
    case "list":
      return block.items.flat();
    case "check": {
      const spans = [...(block.check.why ?? [])];
      if (block.check.kind === "short") {
        spans.push(...(block.check.rubric.model ?? []).flat());
      }
      return spans;
    }
    default:
      return [];
  }
}

/** Answers must address options that exist; rubrics must add up exactly. */
function checkIssues(lesson: Lesson): LessonIssue[] {
  const issues: LessonIssue[] = [];

  lesson.sections.forEach((section, sectionIndex) => {
    section.blocks.forEach((block, blockIndex) => {
      if (block.kind !== "check") return;
      const { check } = block;
      const path: PropertyKey[] = [
        "sections",
        sectionIndex,
        "blocks",
        blockIndex,
        "check",
      ];

      if (check.kind === "mcq" || check.kind === "multi") {
        const answers = check.kind === "mcq" ? [check.answer] : check.answer;
        for (const answer of answers) {
          if (answer >= check.options.length) {
            issues.push({
              path: [...path, "answer"],
              message: `Answer index ${answer} is outside the ${check.options.length} options.`,
            });
          }
        }
      }

      if (check.kind === "match") {
        for (const answer of check.answer) {
          if (answer >= check.right.length) {
            issues.push({
              path: [...path, "answer"],
              message: `Match index ${answer} is outside the ${check.right.length} right-hand items.`,
            });
          }
        }
      }

      if (check.kind === "short") {
        const total = check.rubric.points.reduce(
          (sum, point) => sum + point.marks,
          0,
        );
        if (Math.abs(total - check.rubric.maxMarks) > 1e-9) {
          issues.push({
            path: [...path, "rubric", "maxMarks"],
            message: `Rubric points add up to ${total}, but maxMarks is ${check.rubric.maxMarks}.`,
          });
        }
      }
    });
  });

  return issues;
}
