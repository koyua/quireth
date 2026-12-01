import type { BlockOf } from "../../model/schema";
import { CitationBadge } from "../CitationBadge";
import { Formula } from "../Formula";

/** A display equation: one idea, its own breath, and where it came from. */
export function FormulaBlock({ block }: { block: BlockOf<"formula"> }) {
  return (
    <figure className="my-1">
      <div className="overflow-x-auto rounded-lg border border-stroke/60 bg-content/[0.02] px-4 py-5 text-center">
        <Formula latex={block.latex} display />
      </div>
      {block.caption ? (
        <figcaption className="mt-2 flex items-baseline justify-between gap-4">
          <span className="text-[11.5px] leading-relaxed text-content/40">
            {block.caption}
          </span>
          <CitationBadge source={block.cite} />
        </figcaption>
      ) : (
        <div className="mt-2 flex justify-end">
          <CitationBadge source={block.cite} />
        </div>
      )}
    </figure>
  );
}
