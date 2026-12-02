import {
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { RevealHeight } from "../../../shared/ui/RevealHeight";
import { Shimmer } from "../../../shared/ui/Shimmer";
import type { Question } from "../model/types";

const PRIMARY =
  "inline-flex items-center gap-1.5 rounded-md bg-content px-3 py-1.5 text-[11.5px] font-medium text-background-base transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-content/40 disabled:cursor-default disabled:opacity-30";

function wordCount(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

/**
 * The blank page. A question, a ruled sheet and a word count — no hints, no
 * model answer, no outline. Marking is the parent's job; this form only refuses
 * a blank before asking for one.
 */
export function AnswerSheet({
  question,
  onSubmit,
  pending = false,
  disabledReason,
  error = null,
}: {
  question: Question;
  onSubmit: (answer: string) => void | Promise<void>;
  pending?: boolean;
  /** Set when no marker is injected; the sheet stays visible but inert. */
  disabledReason?: string;
  /** A grading failure reported by the caller. */
  error?: string | null;
}) {
  const [draft, setDraft] = useState("");
  const [blankError, setBlankError] = useState<string | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const disabled = Boolean(disabledReason);
  const message = blankError ?? error;
  const words = wordCount(draft);
  const required = question.markingPoints.filter((point) => point.required).length;

  function submit() {
    if (disabled || pending) return;
    const text = draft.trim();
    if (!text) {
      setBlankError("Write an answer before submitting.");
      area.current?.focus();
      return;
    }
    setBlankError(null);
    void Promise.resolve(onSubmit(text)).catch(() => undefined);
  }

  function onSubmitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    submit();
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey)) return;
    if (event.nativeEvent.isComposing) return;
    event.preventDefault();
    submit();
  }

  return (
    <div className="mx-auto w-full max-w-[68ch] px-6 pt-6 pb-10">
      <div className="flex items-baseline justify-between gap-4">
        <p className="text-[10.5px] font-medium tracking-[0.12em] text-content/35 uppercase">
          Question · {question.marks} {question.marks === 1 ? "mark" : "marks"}
        </p>
        <p className="shrink-0 text-[10.5px] text-content/30 tabular-nums">
          {question.markingPoints.length} points
          {required > 0 ? ` · ${required} required` : ""}
        </p>
      </div>

      <h2 className="mt-3 text-[17px] leading-[1.55] font-medium tracking-[-0.01em] text-content/90">
        {question.prompt}
      </h2>
      {question.cites.length > 0 ? (
        <p className="mt-2 text-[10.5px] text-content/35">
          {question.cites.length}{" "}
          {question.cites.length === 1 ? "cited page" : "cited pages"} ·{" "}
          {question.cites
            .slice(0, 2)
            .map((source) =>
              source.page == null ? source.doc : `${source.doc} p. ${source.page}`,
            )
            .join(" · ")}
          {question.cites.length > 2 ? " · …" : ""}
        </p>
      ) : null}

      <form onSubmit={onSubmitForm} className="mt-6">
        <div className="rounded-lg border border-stroke/60 bg-content/[0.03] transition-colors focus-within:border-content/20">
          <textarea
            ref={area}
            rows={12}
            aria-label="Your answer"
            value={draft}
            disabled={disabled}
            onChange={(event) => {
              setDraft(event.target.value);
              if (blankError) setBlankError(null);
            }}
            onKeyDown={onKeyDown}
            placeholder={
              disabled
                ? "Available once a model is connected"
                : "Answer from memory. The examiner marks points, not length."
            }
            className="block max-h-[70vh] min-h-[320px] w-full resize-y bg-transparent px-4 py-3.5 text-[13.5px] leading-[1.8] text-content outline-none placeholder:text-content/25 disabled:cursor-default"
          />
          <div className="flex items-center justify-between border-t border-stroke/50 px-4 py-2">
            <span className="text-[10.5px] text-content/30 tabular-nums">
              {words} {words === 1 ? "word" : "words"}
            </span>
            <span className="text-[10px] text-content/25">
              Ctrl/⌘ + Enter to mark
            </span>
          </div>
        </div>

        <RevealHeight open={Boolean(message)} animateIn>
          <p className="mt-3 text-[12px] leading-relaxed text-content/55">{message}</p>
        </RevealHeight>

        <div className="mt-4 flex items-end justify-between gap-4">
          <p className="max-w-[42ch] text-[10.5px] leading-relaxed text-content/30">
            {disabled
              ? "Marking is off. The model is not connected yet."
              : "Your answer is marked point by point against the scheme."}
          </p>
          <div className="flex shrink-0 items-center gap-3">
            {pending ? (
              <Shimmer className="text-[11px] text-content/45">
                Marking your answer…
              </Shimmer>
            ) : null}
            <button
              type="submit"
              disabled={disabled || pending}
              className={PRIMARY}
            >
              {pending ? "Marking…" : "Mark answer"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
