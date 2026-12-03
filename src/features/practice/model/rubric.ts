import { z } from "zod";
import type { GradeAward, GradeResult, GradeVerdict, MarkingPoint, Question, SourceRef, Strictness } from "./types";

/** The examiner's posture. Strict is the default: a friendly marker flatters. */
const STRICTNESS_RULE: Record<Strictness, string> = {
  strict:
    "Mark strictly, as an examiner protecting the learner from a false sense of readiness. A point is earned only by an explicit statement in the scheme's own terms. A synonym, a hint, or a conclusion the marker has to complete is not an explicit statement.",
  balanced:
    "Mark as a fair examiner. An explicit statement in the scheme's words, or an unambiguous synonym, earns the point. A point that is only implied does not.",
  lenient:
    "Mark leniently on wording only. An answer that clearly conveys the point in loose words earns it. A point the answer does not actually make still earns nothing.",
};

/** A pass is 60%: the exam floor is 40%, so 40–60% stays borderline. */
const PASS_RATIO = 0.6;
const BORDERLINE_RATIO = 0.4;

function pointLine(point: MarkingPoint): string {
  const marks = point.marks === 1 ? "1 mark" : `${point.marks} marks`;
  return `- [${point.id}] (${marks}${point.required ? ", required" : ""}) ${point.text}`;
}

function sourceLine(source: SourceRef): string {
  const page = source.page == null ? "" : `, p. ${source.page}`;
  const excerpt = source.excerpt ? ` — ${source.excerpt}` : "";
  return `- [${source.id}] ${source.doc}${page}${excerpt}`;
}

/** The grading prompt: scheme, answer, strictness and the exact shape back. */
export function rubricPrompt(input: {
  question: Question;
  answer: string;
  strictness?: Strictness;
}): string {
  const { question, answer, strictness = "strict" } = input;
  const sources =
    question.cites.map(sourceLine).join("\n") ||
    "None supplied. Do not invent a source.";
  return [
    "You are an examiner marking a learner's written answer for an Indian professional examination (CA, CS, CMA, CFA).",
    "You mark the scheme point by point. You do not mark by impression, and you do not round up.",
    "",
    `## Question — ${question.marks} marks`,
    question.prompt.trim(),
    "",
    "## Marking scheme",
    "Each point is independent. The marks shown are that point's full allowance.",
    question.markingPoints.map(pointLine).join("\n"),
    "",
    "## Sources available to the learner",
    sources,
    "",
    "## Learner's answer",
    "<<<ANSWER",
    answer.trim(),
    "ANSWER",
    "",
    `## Strictness: ${strictness}`,
    STRICTNESS_RULE[strictness],
    "",
    "## Rules",
    "1. For every point you award, `evidence` must quote the exact fragment of the learner's answer that earns it, copied character for character. If you cannot quote it, the point is not earned.",
    '2. A point that is merely implied, gestured at, or restated in vague words earns nothing: return `"awarded": false`, `"marks": 0`, `"evidence": null`.',
    "3. Never award a point that is not in the scheme, and never award more than a point's allowance.",
    "4. A required point is pass-critical. Missing one is a serious finding, not a rounding error.",
    "5. Do not award marks for effort, length, structure or confidence. Only for the point being made.",
    "6. If the answer claims a Section, Rule, AS or Ind AS that the sources do not contain, add a line to `citationIssues`.",
    "7. `comment` is one sentence the learner can act on: what was missing, not a restatement of the point.",
    "",
    "## Return exactly this JSON",
    "No prose, no markdown fence, no trailing commentary.",
    "{",
    '  "awards": [',
    '    { "pointId": "<id from the scheme>", "awarded": true, "marks": 2, "evidence": "<verbatim fragment>", "comment": "<why>" }',
    "  ],",
    '  "totalAwarded": <sum of the marks you awarded>,',
    '  "citationIssues": ["<missing or unsupported citation>"]',
    "}",
  ].join("\n");
}

const awardSchema = z.object({
  pointId: z.string().min(1),
  awarded: z.boolean(),
  marks: z.number().nullable().optional(),
  evidence: z.string().nullable().optional(),
  comment: z.string().nullable().optional(),
});

const gradeSchema = z.object({
  awards: z.array(awardSchema),
  citationIssues: z.array(z.string()).optional(),
});

type RawAward = z.infer<typeof awardSchema>;
type RawGrade = z.infer<typeof gradeSchema>;

/** The brace that closes the object opened at `start`, strings included. */
function balancedObject(text: string, start: number): string | null {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = start; index < text.length; index += 1) {
    const char = text[index];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
    } else if (char === '"') inString = true;
    else if (char === "{") depth += 1;
    else if (char === "}" && --depth === 0) return text.slice(start, index + 1);
  }
  return null;
}

/** Whole text, fenced blocks, then each opening brace: the model wraps JSON. */
function* candidates(raw: string): Generator<string> {
  const text = raw.trim();
  if (!text) return;
  yield text;
  for (const match of text.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)) {
    if (match[1]) yield match[1].trim();
  }
  for (let index = 0; index < text.length; index += 1) {
    if (text[index] !== "{") continue;
    const object = balancedObject(text, index);
    if (object) yield object;
  }
}

function extractGrade(raw: string): RawGrade {
  for (const candidate of candidates(raw)) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(candidate);
    } catch {
      continue;
    }
    const validated = gradeSchema.safeParse(parsed);
    if (validated.success) return validated.data;
  }
  throw new Error("The marker returned no grade object with an `awards` array.");
}

/** A point's allowance, never negative, rounded to two decimals. */
function allowanceOf(point: MarkingPoint): number {
  return point.marks > 0 ? round2(point.marks) : 0;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function clampMarks(marks: number, allowance: number): number {
  if (!Number.isFinite(marks) || marks <= 0) return 0;
  return Math.min(round2(marks), allowance);
}

/**
 * One point's award. Strictness withholds an award the marker could not quote;
 * it never invents one.
 */
function buildAward(
  point: MarkingPoint,
  raw: RawAward | undefined,
  strictness: Strictness,
): GradeAward {
  if (!raw) {
    return {
      pointId: point.id,
      awarded: false,
      marks: 0,
      evidence: null,
      comment:
        "No award returned for this point. Strict marking treats silence as a miss.",
    };
  }
  const evidence = raw.evidence?.trim() ?? "";
  const quoted = evidence.length > 0 ? evidence : null;
  const unquoted = strictness === "strict" && raw.awarded && quoted === null;
  const claimed = clampMarks(raw.marks ?? point.marks, allowanceOf(point));
  const awarded = raw.awarded && !unquoted && claimed > 0;
  return {
    pointId: point.id,
    awarded,
    marks: awarded ? claimed : 0,
    evidence: awarded ? quoted : null,
    comment: unquoted
      ? "Refused: strict marking requires the examiner to quote the fragment that earns the point, and this award cited none."
      : (raw.comment?.trim() ??
        (awarded ? "" : "The answer does not state this point.")),
  };
}

function verdictFor(
  awarded: number,
  available: number,
  requiredMissed: boolean,
): GradeVerdict {
  if (available <= 0) return "fail";
  const ratio = awarded / available;
  if (ratio >= PASS_RATIO) return requiredMissed ? "borderline" : "pass";
  return ratio >= BORDERLINE_RATIO ? "borderline" : "fail";
}

/**
 * Turn the marker's reply into a result the app can trust: totals summed from
 * the awards, every mark clamped, missing awards treated as misses.
 */
export function parseGrade(
  raw: string,
  question: Question,
  strictness: Strictness,
): GradeResult {
  const parsed = extractGrade(raw);
  const awards = question.markingPoints.map((point) =>
    buildAward(
      point,
      parsed.awards.find((award) => award.pointId === point.id),
      strictness,
    ),
  );
  const totalAvailable = round2(
    question.markingPoints.reduce((sum, point) => sum + allowanceOf(point), 0),
  );
  const totalAwarded = round2(
    awards.reduce((sum, award) => sum + award.marks, 0),
  );
  const missedPoints = question.markingPoints
    .filter((point, index) => awards[index].marks < allowanceOf(point))
    .map((point) => point.text);
  const requiredMissed = question.markingPoints.some(
    (point, index) => point.required && awards[index].marks < allowanceOf(point),
  );
  return {
    questionId: question.id,
    totalAwarded,
    totalAvailable,
    awards,
    missedPoints,
    citationIssues:
      parsed.citationIssues
        ?.map((issue) => issue.trim())
        .filter((issue) => issue.length > 0) ?? [],
    verdict: verdictFor(totalAwarded, totalAvailable, requiredMissed),
  };
}
