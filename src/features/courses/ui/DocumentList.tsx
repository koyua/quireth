import { useState } from "react";
import { File, Trash2 } from "../../../shared/ui/icons";
import type { DocMeta } from "../model/types";
import { emptyPageNote, likelyScanned } from "./format";

/**
 * One row per document. The warning is a sentence, not a badge: a scanned book
 * is a fact about the source the learner can fix outside quireth, so it is
 * said plainly and once. Removal is a two-step, in-place confirmation.
 */
export function DocumentList({
  docs,
  onRemove,
  disabled = false,
}: {
  docs: readonly DocMeta[];
  onRemove: (doc: DocMeta) => void | Promise<void>;
  /** Locked while a lesson is being generated from this list. */
  disabled?: boolean;
}) {
  const [armedId, setArmedId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);

  if (docs.length === 0) {
    return (
      <p className="py-6 text-[12px] text-content/35">
        No documents in this course.
      </p>
    );
  }

  async function remove(doc: DocMeta) {
    if (disabled) return;
    setRemovingId(doc.id);
    try {
      await onRemove(doc);
      setArmedId(null);
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <ul className="border-t border-stroke/50">
      {docs.map((doc) => {
        const note = emptyPageNote(doc);
        const scan = likelyScanned(doc);
        const armed = armedId === doc.id;
        const removing = removingId === doc.id;

        return (
          <li
            key={doc.id}
            className="group flex items-start gap-3 border-b border-stroke/50 px-1 py-3"
          >
            <File className="mt-[3px] size-3.5 shrink-0 text-content/25" />
            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 items-baseline gap-2">
                <span className="truncate text-[12.5px] leading-snug text-content/85">
                  {doc.name}
                </span>
                <span className="shrink-0 text-[10.5px] text-content/30 tabular-nums">
                  {doc.pages} {doc.pages === 1 ? "page" : "pages"}
                </span>
              </div>
              {note ? (
                <p
                  className={`mt-1 text-[10.5px] leading-snug ${
                    scan ? "text-content/45" : "text-content/30"
                  }`}
                >
                  {note}
                </p>
              ) : null}
            </div>

            {armed ? (
              <div className="flex shrink-0 items-center gap-1 pt-px">
                <span className="text-[10.5px] text-content/35">Remove?</span>
                <button
                  type="button"
                  autoFocus
                  disabled={removing || disabled}
                  onClick={() => void remove(doc)}
                  className="rounded px-1.5 py-0.5 text-[10.5px] text-content/80 transition-colors hover:bg-content/8 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-content/40 disabled:opacity-40"
                >
                  {removing ? "Removing…" : "Remove"}
                </button>
                <button
                  type="button"
                  disabled={removing}
                  onClick={() => setArmedId(null)}
                  className="rounded px-1.5 py-0.5 text-[10.5px] text-content/35 transition-colors hover:bg-content/8 hover:text-content/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-content/40 disabled:opacity-40"
                >
                  Keep
                </button>
              </div>
            ) : (
              <button
                type="button"
                aria-label={`Remove ${doc.name}`}
                disabled={disabled}
                onClick={() => setArmedId(doc.id)}
                className="grid size-6 shrink-0 place-items-center rounded-md text-content/20 transition-colors hover:bg-content/8 hover:text-content/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-content/40 disabled:cursor-default disabled:opacity-25 disabled:hover:bg-transparent"
              >
                <Trash2 className="size-3.5" />
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
