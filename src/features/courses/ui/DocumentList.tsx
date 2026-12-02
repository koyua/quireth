import { useState } from "react";
import { File, Trash2 } from "../../../shared/ui/icons";
import { Modal } from "../../../shared/ui/Modal";
import { SecondaryButton } from "../../../shared/ui/SecondaryButton";
import type { DocMeta } from "../model/types";
import { emptyPageNote, likelyScanned } from "./format";

/**
 * One row per document. The warning is a sentence, not a badge: a scanned book
 * is a fact about the source the learner can fix outside quireth, so it is
 * said plainly and once. Removal asks in a dialog before it deletes.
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

  const armedDoc = docs.find((doc) => doc.id === armedId) ?? null;
  const removing = armedDoc !== null && removingId === armedDoc.id;

  return (
    <>
      <ul>
        {docs.map((doc) => {
          const note = emptyPageNote(doc);
          const scan = likelyScanned(doc);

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

              <SecondaryButton
                aria-label={`Remove ${doc.name}`}
                disabled={disabled}
                onClick={() => setArmedId(doc.id)}
              >
                <Trash2 className="size-3.5" />
              </SecondaryButton>
            </li>
          );
        })}
      </ul>

      {armedDoc ? (
        <Modal
          onClose={() => setArmedId(null)}
          title="Remove?"
          description={armedDoc.name}
          size="sm"
          hideClose
        >
          <div className="flex items-center justify-end gap-2 px-4 py-4">
            <SecondaryButton
              disabled={removing}
              onClick={() => setArmedId(null)}
            >
              Keep
            </SecondaryButton>
            <SecondaryButton
              danger
              autoFocus
              disabled={removing || disabled}
              onClick={() => void remove(armedDoc)}
            >
              {removing ? "Removing…" : "Remove"}
            </SecondaryButton>
          </div>
        </Modal>
      ) : null}
    </>
  );
}
