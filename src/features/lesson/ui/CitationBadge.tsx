import type { SourceRef } from "../model/schema";

/**
 * A citation mark, not a link — yet. It is a button because it will open the
 * source at this page, and because a page number that cannot be reached by
 * keyboard would be a worse promise than no page number at all.
 */
export function CitationBadge({
  source,
  className,
}: {
  source: SourceRef;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={`Source ${source.docId}, page ${source.page}`}
      title={source.quote}
      className={`inline-flex shrink-0 items-center rounded-full border border-stroke px-1.5 py-px text-[10px] font-medium leading-[1.45] tracking-[0.01em] text-content/40 tabular-nums transition-colors hover:text-content/65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-content/50 ${
        className ?? ""
      }`}
    >
      p.&nbsp;{source.page}
    </button>
  );
}
