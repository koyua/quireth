import { FilePlus, Sparkles } from "../../../shared/ui/icons";
import { PaneHeader } from "../../../shared/ui/PaneHeader";
import { SecondaryButton } from "../../../shared/ui/SecondaryButton";
import { Shimmer } from "../../../shared/ui/Shimmer";
import type { DocMeta } from "../model/types";
import { DocumentList } from "./DocumentList";
import { EmptyState } from "./EmptyState";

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
          <Shimmer as="p" className="text-[12px] text-content/30" duration={1.6}>
            Reading documents…
          </Shimmer>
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
        <PaneHeader className="mt-7 h-auto min-h-9 flex-wrap">
          <h2 className="min-w-0 truncate">Documents</h2>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <SecondaryButton onClick={onAddPdf} disabled={working}>
              <FilePlus className="size-3.5" />
              {adding ? "Choosing…" : "Add PDF"}
            </SecondaryButton>
            <SecondaryButton
              onClick={onGenerate}
              disabled={!canGenerate || generating || working}
              title={
                modelConnected
                  ? "Generate a lesson from these documents"
                  : "Lesson generation needs a connected model"
              }
            >
              <Sparkles className="size-3.5" />
              {generating ? "Generating…" : "Generate lesson"}
            </SecondaryButton>
          </div>
        </PaneHeader>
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
