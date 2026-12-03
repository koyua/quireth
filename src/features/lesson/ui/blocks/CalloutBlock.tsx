import type { BlockOf } from "../../model/schema";
import { CitationBadge } from "../CitationBadge";
import { SpanText } from "../SpanText";

type Tone = BlockOf<"callout">["tone"];

/** Weight, not colour: the labels carry the difference, the rule stays quiet. */
const TONE: Record<Tone, { label: string; rule: string }> = {
  note: { label: "Note", rule: "border-content/15" },
  warning: { label: "Watch out", rule: "border-content/35" },
  exam: { label: "Exam", rule: "border-content/60" },
};

export function CalloutBlock({ block }: { block: BlockOf<"callout"> }) {
  const tone = TONE[block.tone];

  return (
    <aside
      className={`rounded-r-md border-l-2 bg-content/[0.025] py-3 pl-4 pr-4 ${tone.rule}`}
    >
      <div className="flex items-center justify-between gap-4">
        <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-content/40">
          {tone.label}
        </span>
        <CitationBadge source={block.cite} />
      </div>
      <p className="mt-1.5 text-[14.5px] leading-[1.7] text-content/80">
        <SpanText spans={block.spans} />
      </p>
    </aside>
  );
}
