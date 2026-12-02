import { FilePlus, Sparkles } from "../../../shared/ui/icons";
import type { DocMeta } from "../model/types";
import { DocumentList } from "./DocumentList";
import { EmptyState } from "./EmptyState";
import { BUTTON_PRIMARY, BUTTON_QUIET } from "./styles";

/**
 * The document shelf: the loading line, the honest empty state, or the list.
 * Add and generate sit on the heading line so nothing stands between the
 * learner and the documents.
 */
export function MaterialPane({
  docs,
  loading,
  adding,
  working,
  canGenerate,
  generating,
  modelConnected,
  onAddPdf,
  onGenerate,
  onRemove,
  removeDisabled = false,
}: {
  docs: readonly DocMeta[];
  loading: boolean;
  adding: boolean;
  working: boolean;
  canGenerate: boolean;
  generating: boolean;
  modelConnected: boolean;
  onAddPdf: () => void;
  onGenerate: () => void;
  onRemove: (doc: DocMeta) => void | Promise<void>;
  removeDisabled?: boolean;
}) {
  if (loading) {
    return (
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-[68ch] px-6 py-10">
          <p className="text-[12px] text-content/30">Reading documents…</p>
        </div>
      </div>
    );
  }

  if (docs.length === 0) {
    return (
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-[68ch] px-6 py-10">
          <EmptyState
            firstRun={false}
            actionLabel="Add a PDF"
            onAddFirstPdf={onAddPdf}
            busy={working}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-none">
      <div className="mx-auto w-full max-w-[68ch] px-6 pb-16">
        <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[10.5px] font-medium tracking-[0.1em] text-content/35 uppercase">
            Documents
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onAddPdf}
              disabled={working}
              className={BUTTON_QUIET}
            >
              <FilePlus className="size-3.5" />
              {adding ? "Choosing…" : "Add PDF"}
            </button>
            <button
              type="button"
              onClick={onGenerate}
              disabled={!canGenerate || generating || working}
              title={
                modelConnected
                  ? "Generate a lesson from these documents"
                  : "Lesson generation needs a connected model"
              }
              className={BUTTON_PRIMARY}
            >
              <Sparkles className="size-3.5" />
              {generating ? "Generating…" : "Generate lesson"}
            </button>
          </div>
        </div>
        <div className="mt-2">
          <DocumentList
            docs={docs}
            onRemove={onRemove}
            disabled={removeDisabled}
          />
        </div>
      </div>
    </div>
  );
}
