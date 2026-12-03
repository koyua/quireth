import type { BlockOf, CheckSpec, Rubric } from "../../model/schema";
import { CitationBadge } from "../CitationBadge";

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

const KIND_LABEL: Record<CheckSpec["kind"], string> = {
  mcq: "Practice · one answer",
  multi: "Practice · select all that apply",
  fill: "Practice · fill the blank",
  order: "Practice · put in order",
  match: "Practice · match the columns",
  numeric: "Practice · numeric answer",
  short: "Practice · written answer",
};

/**
 * A question as it appears in the document: prompt, options, and — for written
 * work — the marking scheme. It deliberately renders no answer and no `why`;
 * those belong to the review surface, where answering is the point.
 */
export function CheckBlock({ block }: { block: BlockOf<"check"> }) {
  const { check } = block;

  return (
    <section className="rounded-lg border border-stroke/70 bg-content/[0.015] p-4">
      <div className="flex items-baseline justify-between gap-4">
        <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-content/35">
          {KIND_LABEL[check.kind]}
        </span>
        <CitationBadge source={block.cite} />
      </div>
      <p className="mt-2 text-[14.5px] leading-[1.65] text-content/90">
        {check.prompt}
      </p>
      <div className="mt-3">
        <CheckBody check={check} />
      </div>
    </section>
  );
}

function CheckBody({ check }: { check: CheckSpec }) {
  switch (check.kind) {
    case "mcq":
    case "multi":
      return <Options options={check.options} />;
    case "fill":
      return (
        <p className="text-[14px] leading-[1.75] text-content/75">
          {check.before}
          <Blank />
          {check.after}
        </p>
      );
    case "order":
      return (
        <ol className="space-y-1.5">
          {check.items.map((item, index) => (
            <li
              key={index}
              className="flex gap-2.5 text-[14px] leading-[1.6] text-content/75"
            >
              <span className="w-4 shrink-0 text-[11px] font-medium text-content/30 tabular-nums">
                {index + 1}
              </span>
              <span>{item}</span>
            </li>
          ))}
        </ol>
      );
    case "match":
      return (
        <div className="grid grid-cols-2 gap-x-6">
          <ol className="space-y-1.5">
            {check.left.map((item, index) => (
              <li
                key={index}
                className="flex gap-2 text-[13.5px] leading-[1.55] text-content/75"
              >
                <span className="w-3.5 shrink-0 text-[11px] font-medium text-content/30">
                  {LETTERS[index] ?? String(index + 1)}
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ol>
          <ol className="space-y-1.5">
            {check.right.map((item, index) => (
              <li
                key={index}
                className="flex gap-2 text-[13.5px] leading-[1.55] text-content/75"
              >
                <span className="w-3.5 shrink-0 text-[11px] font-medium text-content/30 tabular-nums">
                  {index + 1}
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ol>
        </div>
      );
    case "numeric":
      return (
        <div className="flex items-baseline gap-2 text-[14px] leading-[1.75] text-content/75">
          <Blank className="w-24" />
          {check.unit ? (
            <span className="text-content/50">{check.unit}</span>
          ) : null}
        </div>
      );
    case "short":
      return <RubricTable rubric={check.rubric} />;
  }
}

function Options({ options }: { options: readonly string[] }) {
  return (
    <ol className="space-y-1.5">
      {options.map((option, index) => (
        <li
          key={index}
          className="flex gap-2.5 text-[14px] leading-[1.6] text-content/75"
        >
          <span className="w-4 shrink-0 text-[11px] font-medium text-content/30">
            {LETTERS[index] ?? String(index + 1)}
          </span>
          <span>{option}</span>
        </li>
      ))}
    </ol>
  );
}

function Blank({ className }: { className?: string }) {
  return (
    <>
      <span
        aria-hidden="true"
        className={`mx-1 inline-block border-b border-content/25 align-baseline ${
          className ?? "w-16"
        }`}
      />
      <span className="sr-only">blank</span>
    </>
  );
}

function RubricTable({ rubric }: { rubric: Rubric }) {
  return (
    <div className="rounded-md border border-stroke/60">
      <ol className="divide-y divide-stroke/60">
        {rubric.points.map((point) => (
          <li
            key={point.id}
            className="flex items-baseline justify-between gap-4 px-3 py-2"
          >
            <span className="text-[13px] leading-[1.55] text-content/75">
              {point.text}
            </span>
            <span className="shrink-0 text-[10.5px] font-medium text-content/35 tabular-nums">
              {point.marks} {point.marks === 1 ? "mark" : "marks"}
            </span>
          </li>
        ))}
      </ol>
      <div className="flex items-baseline justify-between border-t border-stroke/60 px-3 py-1.5">
        <span className="text-[9.5px] font-medium uppercase tracking-[0.1em] text-content/30">
          Marking scheme
        </span>
        <span className="text-[10.5px] text-content/40 tabular-nums">
          {rubric.maxMarks} marks
        </span>
      </div>
    </div>
  );
}
