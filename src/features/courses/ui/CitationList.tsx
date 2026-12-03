import { File } from "../../../shared/ui/icons";
import type { Citation } from "./citations";

/**
 * Sources read like footnotes, not badges: document, page, then the covered
 * sentence. `dense` is the same information on one line, for a lesson header.
 */
export function CitationList({
  citations,
  dense = false,
}: {
  citations: readonly Citation[];
  dense?: boolean;
}) {
  if (citations.length === 0) return null;

  if (dense) {
    return (
      <ul className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        {citations.map((citation) => (
          <li
            key={`${citation.docId}:${citation.page}`}
            className="flex min-w-0 items-baseline gap-1 text-[10.5px] text-content/40"
            title={citation.quote}
          >
            <File className="size-3 shrink-0 self-center text-content/25" />
            <span className="max-w-[22ch] truncate text-content/55">
              {citation.docName}
            </span>
            <span className="shrink-0 tabular-nums">p.&nbsp;{citation.page}</span>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <ul className="divide-y divide-stroke/40 border-t border-stroke/50">
      {citations.map((citation) => (
        <li
          key={`${citation.docId}:${citation.page}`}
          className="py-2.5 first:pt-3 last:pb-0"
        >
          <div className="flex min-w-0 items-center gap-1.5 text-[11.5px]">
            <File className="size-3.5 shrink-0 text-content/30" />
            <span className="truncate text-content/65">{citation.docName}</span>
            <span className="shrink-0 text-content/30 tabular-nums">
              p.&nbsp;{citation.page}
            </span>
          </div>
          {citation.quote ? (
            <p className="mt-1 line-clamp-2 pl-5 text-[11.5px] leading-relaxed text-content/40">
              {citation.quote}
            </p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
