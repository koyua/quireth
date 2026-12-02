import type { Lesson } from "../../lesson/model/schema";
import { LessonView } from "../../lesson/ui/LessonView";
import { RefreshCw } from "../../../shared/ui/icons";
import type { DocMeta } from "../model/types";
import { CitationList } from "./CitationList";
import { citationsFromLesson } from "./citations";

/**
 * A generated lesson, its provenance, and one action to replace it. The lesson
 * document is rendered by the existing LessonView; this pane adds only the
 * frame — where it came from and how to regenerate it.
 */
export function LessonPane({
  lesson,
  docs,
  onRegenerate,
  regenerating = false,
  error = null,
}: {
  lesson: Lesson;
  docs: readonly DocMeta[];
  onRegenerate?: () => void;
  regenerating?: boolean;
  error?: string | null;
}) {
  const citations = citationsFromLesson(lesson, docs);
  const pages = citations.length;
  const regenerate = Boolean(onRegenerate) && !regenerating;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="mx-auto flex w-full max-w-[68ch] shrink-0 items-start justify-between gap-6 px-6 pt-8">
        <div>
          <p className="text-[10.5px] font-medium tracking-[0.12em] text-content/35 uppercase">
            Lesson
          </p>
          <p className="mt-1 text-[11.5px] text-content/35 tabular-nums">
            {lesson.estimatedMinutes} min read · {pages}{" "}
            {pages === 1 ? "source page" : "source pages"}
          </p>
        </div>
        <button
          type="button"
          onClick={onRegenerate}
          disabled={!regenerate}
          title={
            onRegenerate
              ? "Replace this lesson with a fresh generation"
              : "Lesson generation needs a connected model"
          }
          className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-stroke/80 px-2.5 py-1 text-[11.5px] text-content/65 transition-colors hover:bg-content/5 hover:text-content focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-content/40 disabled:cursor-default disabled:opacity-35"
        >
          <RefreshCw className="size-3" />
          {regenerating ? "Regenerating…" : "Regenerate"}
        </button>
      </div>

      {regenerating ? (
        <p className="mx-auto mt-3 w-full max-w-[68ch] px-6 text-[11px] text-content/35">
          Regenerating from the current documents…
        </p>
      ) : null}
      {error ? (
        <p className="mx-auto mt-3 w-full max-w-[68ch] px-6 text-[12px] leading-relaxed text-content/50">
          {error}
        </p>
      ) : null}

      <div className="mx-auto mt-5 w-full max-w-[68ch] shrink-0 px-6">
        <div className="border-t border-stroke/50 pt-3">
          <p className="text-[10.5px] font-medium tracking-[0.1em] text-content/30 uppercase">
            Built from
          </p>
          <div className="mt-1.5">
            {citations.length > 0 ? (
              <CitationList citations={citations} dense />
            ) : (
              <p className="text-[10.5px] text-content/30">
                No source pages were recorded.
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-none">
        <LessonView lesson={lesson} />
      </div>
    </div>
  );
}
