import type { GradeAward, MarkingPoint } from "../model/types";

export type MarkedRow = {
  point: MarkingPoint;
  award: GradeAward | undefined;
  earned: number;
  missed: boolean;
};

export function formatMark(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(2)));
}

function reasonOf(row: MarkedRow): string {
  const comment = row.award?.comment.trim();
  if (comment) return comment;
  if (!row.award) return "The marker returned no award for this point.";
  return "The answer does not state this point in the scheme's terms.";
}

/** A missed point carries the scheme's text, the reason, and the zero. */
export function MissedRow({ row }: { row: MarkedRow }) {
  return (
    <li data-state="missed" className="border-b border-stroke/50 py-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[13.5px] leading-[1.6] text-content/90">
            {row.point.text}
          </p>
          {row.point.required ? (
            <p className="mt-1 text-[10px] font-medium tracking-[0.08em] text-content/45 uppercase">
              Required point
            </p>
          ) : null}
        </div>
        <span className="shrink-0 pt-px text-[11.5px] text-content/50 tabular-nums">
          {formatMark(row.earned)} / {formatMark(row.point.marks)}
        </span>
      </div>
      <p className="mt-2 max-w-[60ch] text-[12.5px] leading-[1.65] text-content/60">
        {reasonOf(row)}
      </p>
    </li>
  );
}

/** An earned point is a receipt: quiet, one line, with the quoted evidence. */
export function EarnedRow({ row }: { row: MarkedRow }) {
  return (
    <li data-state="earned" className="border-b border-stroke/40 py-2.5">
      <div className="flex items-baseline justify-between gap-4">
        <p className="text-[12px] leading-snug text-content/55">
          {row.point.text}
        </p>
        <span className="shrink-0 text-[10.5px] text-content/35 tabular-nums">
          {formatMark(row.earned)} / {formatMark(row.point.marks)}
        </span>
      </div>
      {row.award?.evidence ? (
        <p className="mt-1 text-[11px] leading-snug text-content/35">
          “{row.award.evidence}”
        </p>
      ) : null}
      {row.award?.comment ? (
        <p className="mt-1 text-[11px] leading-snug text-content/30">
          {row.award.comment}
        </p>
      ) : null}
    </li>
  );
}
