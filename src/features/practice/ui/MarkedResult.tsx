import { useState } from "react";
import { CircleAlert } from "../../../shared/ui/icons";
import { Modal } from "../../../shared/ui/Modal";
import { SecondaryButton } from "../../../shared/ui/SecondaryButton";
import type { GradeResult, Question } from "../model/types";
import {
  EarnedRow,
  MissedRow,
  formatMark,
  type MarkedRow,
} from "./MarkedPoints";

const PRIMARY =
  "inline-flex items-center gap-1.5 rounded-md bg-content px-3 py-1.5 text-[11.5px] font-medium text-background-base transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-content/40 disabled:cursor-default disabled:opacity-30";

const VERDICT: Record<GradeResult["verdict"], string> = {
  pass: "At the pass standard.",
  borderline: "Borderline — below the pass standard.",
  fail: "Below the exam floor.",
};

/** Mirrors rubric.ts: 60% passes, 40% is the borderline floor. */
const PASS_PERCENT = 60;
const FLOOR_PERCENT = 40;

function percentOf(result: GradeResult): number {
  if (!(result.totalAvailable > 0)) return 0;
  return Math.round((result.totalAwarded / result.totalAvailable) * 100);
}

function rowsOf(question: Question, result: GradeResult): MarkedRow[] {
  return question.markingPoints.map((point) => {
    const award = result.awards.find((entry) => entry.pointId === point.id);
    const earned = Math.min(point.marks, Math.max(0, award?.marks ?? 0));
    return { point, award, earned, missed: earned < point.marks };
  });
}

/**
 * The marked sheet. Missed points come first and carry the room; earned points
 * are kept as a receipt, not as the headline. The total is compared with the
 * exam's pass standard and floor, because a ratio alone flatters.
 */
export function MarkedResult({
  question,
  result,
  onNext,
  onPracticeAgain,
  onQueue,
  notice = null,
}: {
  question: Question;
  result: GradeResult;
  onNext?: () => void;
  onPracticeAgain?: () => void;
  onQueue?: () => void;
  /** A storage or save warning the caller needs shown with the result. */
  notice?: string | null;
}) {
  const [rulesOpen, setRulesOpen] = useState(false);
  const rows = rowsOf(question, result);
  const missed = rows.filter((row) => row.missed);
  const earned = rows.filter((row) => !row.missed);
  const percent = percentOf(result);
  const requiredMissed = rows.some((row) => row.missed && row.point.required);
  const verdict =
    result.verdict === "borderline" &&
    requiredMissed &&
    percent >= PASS_PERCENT
      ? "Borderline — a required point was missed."
      : VERDICT[result.verdict];

  return (
    <div className="mx-auto w-full max-w-[68ch] px-6 pt-6 pb-10">
      <div className="flex items-baseline justify-between gap-4">
        <p className="text-[10.5px] font-medium tracking-[0.12em] text-content/35 uppercase">
          Marked answer
        </p>
        <p className="shrink-0 text-[10.5px] text-content/30 tabular-nums">
          {question.marks} {question.marks === 1 ? "mark" : "marks"} question
        </p>
      </div>

      <div className="mt-4 flex items-end justify-between gap-6">
        <div>
          <p className="text-[18px] leading-none font-medium tracking-[-0.02em] text-content/85 tabular-nums">
            {formatMark(result.totalAwarded)}
            <span className="text-[12.5px] font-normal text-content/30">
              {" "}
              / {formatMark(result.totalAvailable)}
            </span>
          </p>
          <p className="mt-1.5 text-[10.5px] text-content/35 tabular-nums">
            {percent}% · pass is {PASS_PERCENT}%
          </p>
        </div>
        <p className="max-w-[26ch] text-right text-[12px] leading-snug text-content/60">
          {verdict}
        </p>
      </div>

      <div className="mt-5 grid grid-cols-3 divide-x divide-stroke/50 border-y border-stroke/60">
        <div className="py-2.5 pr-3">
          <p className="text-[13px] text-content/80 tabular-nums">{percent}%</p>
          <p className="mt-0.5 text-[10px] text-content/35">Your mark</p>
        </div>
        <div className="px-3 py-2.5">
          <p className="text-[13px] text-content/55 tabular-nums">
            {PASS_PERCENT}%
          </p>
          <p className="mt-0.5 text-[10px] text-content/35">Pass standard</p>
        </div>
        <div className="py-2.5 pl-3">
          <p className="text-[13px] text-content/40 tabular-nums">
            {FLOOR_PERCENT}%
          </p>
          <p className="mt-0.5 text-[10px] text-content/35">Exam floor</p>
        </div>
      </div>
      {question.marks !== result.totalAvailable ? (
        <p className="mt-2 text-[10.5px] leading-relaxed text-content/35">
          The exam allots {formatMark(question.marks)} marks to this question;
          the marked scheme totals {formatMark(result.totalAvailable)}.
        </p>
      ) : null}
      {notice ? (
        <p className="mt-3 border-l-2 border-stroke pl-3 text-[11.5px] leading-relaxed text-content/55">
          {notice}
        </p>
      ) : null}

      <section aria-labelledby="missed-points" className="mt-8">
        <div className="flex items-baseline justify-between gap-4">
          <h2
            id="missed-points"
            className="text-[10.5px] font-medium tracking-[0.12em] text-content/35 uppercase"
          >
            Missed points
          </h2>
          <span className="text-[10.5px] text-content/30 tabular-nums">
            {missed.length} of {rows.length}
          </span>
        </div>
        {missed.length > 0 ? (
          <ul className="mt-2 border-t border-stroke/50">
            {missed.map((row) => (
              <MissedRow key={row.point.id} row={row} />
            ))}
          </ul>
        ) : (
          <p className="mt-2 border-t border-stroke/50 pt-3 text-[12.5px] text-content/45">
            Every point in the scheme was earned.
          </p>
        )}
      </section>

      {earned.length > 0 ? (
        <section aria-labelledby="earned-points" className="mt-6">
          <h2
            id="earned-points"
            className="text-[10.5px] font-medium tracking-[0.12em] text-content/30 uppercase"
          >
            Earned
          </h2>
          <ul className="mt-1">
            {earned.map((row) => (
              <EarnedRow key={row.point.id} row={row} />
            ))}
          </ul>
        </section>
      ) : null}

      {result.citationIssues.length > 0 ? (
        <section className="mt-6 border-t border-stroke/50 pt-4">
          <h2 className="text-[10.5px] font-medium tracking-[0.12em] text-content/35 uppercase">
            Sourcing
          </h2>
          <ul className="mt-2 space-y-1.5">
            {result.citationIssues.map((issue) => (
              <li
                key={issue}
                className="flex gap-2 text-[12px] leading-[1.6] text-content/55"
              >
                <CircleAlert className="mt-[3px] size-3 shrink-0 text-content/30" />
                <span>{issue}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="mt-8 flex flex-wrap items-center gap-2 border-t border-stroke/50 pt-4">
        {onNext ? (
          <button type="button" onClick={onNext} className={PRIMARY}>
            Next question
          </button>
        ) : onQueue ? (
          <SecondaryButton onClick={onQueue}>Back to queue</SecondaryButton>
        ) : null}
        {onPracticeAgain ? (
          <SecondaryButton onClick={onPracticeAgain}>
            Try this question again
          </SecondaryButton>
        ) : null}
        <SecondaryButton onClick={() => setRulesOpen(true)}>
          How this is marked
        </SecondaryButton>
      </div>

      {rulesOpen ? (
        <Modal
          title="How this is marked"
          description="Strict marking, point by point"
          size="sm"
          onClose={() => setRulesOpen(false)}
        >
          <div className="space-y-3 px-4 pt-3 pb-5 text-[12.5px] leading-[1.7] text-content/60">
            <p>
              Every point in the scheme is marked on its own. A point is earned
              only when the answer states it in the scheme's terms; a synonym, a
              hint, or a conclusion the examiner has to complete earns nothing.
            </p>
            <p>
              An award must quote the fragment that earns it. If the marker
              cannot quote the answer, the point is refused.
            </p>
            <p>
              60% is the pass standard. 40–59% is borderline. Below 40% is a
              fail. Marks are never given for length, structure, confidence or
              effort.
            </p>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
