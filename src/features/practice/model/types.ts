/**
 * The grading contract. A question is a marking scheme, not a prompt with an
 * answer attached: the points are what an examiner pays for, so every mark the
 * learner loses can be pointed at a specific line they did not write.
 */

/** Where a question was generated from (.agents/01-lesson-schema.md). */
export type SourceRef = {
  /** Stable within a course. */
  id: string;
  /** File name or URL. */
  doc: string;
  page?: number;
  /** The covered range, for citation hover. */
  excerpt?: string;
};

/** One payable statement in an examiner's scheme. */
export type MarkingPoint = {
  id: string;
  text: string;
  /** Full allowance for this point. A point is the smallest unit of credit. */
  marks: number;
  /** Pass-critical: missing it caps the verdict even when the total is high. */
  required: boolean;
};

export type Question = {
  id: string;
  prompt: string;
  /** Marks the exam allots to the question as a whole. */
  marks: number;
  markingPoints: MarkingPoint[];
  /** Acceptable shape, not a script to memorise. */
  modelAnswer?: string;
  cites: SourceRef[];
};

/** How hard the examiner marks. Strict is the default. */
export type Strictness = "strict" | "balanced" | "lenient";

export type GradeAward = {
  pointId: string;
  awarded: boolean;
  /** Marks credited; 0 when not awarded, never above the point's allowance. */
  marks: number;
  /** Verbatim fragment that earns the point; null when nothing was quoted. */
  evidence: string | null;
  comment: string;
};

export type GradeVerdict = "pass" | "borderline" | "fail";

export type GradeResult = {
  questionId: string;
  totalAwarded: number;
  /** Sum of the scheme's point allowances. The scheme, not `Question.marks`, is the denominator. */
  totalAvailable: number;
  awards: GradeAward[];
  /** Text of every point that was not fully awarded, in scheme order. */
  missedPoints: string[];
  /** Issues the marker reported; `checkCitations` adds the mechanical ones. */
  citationIssues: string[];
  verdict: GradeVerdict;
};
