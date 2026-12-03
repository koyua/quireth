import { useEffect, useRef } from "react";
import { CitationList } from "./CitationList";
import type { Citation } from "./citations";

export type AskTurnRecord = {
  id: string;
  question: string;
  answer: string;
  citations: readonly Citation[];
  searched: boolean;
  status: "streaming" | "done" | "error";
  error?: string;
};

/**
 * The transcript. Questions are set in the learner's voice, answers are inset
 * behind a rule, and sources sit under the answer they support. Auto-scroll
 * follows the stream without ever deciding the answer.
 */
export function AskTranscript({
  turns,
  connected,
  disabledReason,
  active = true,
}: {
  turns: readonly AskTurnRecord[];
  connected: boolean;
  disabledReason: string;
  active?: boolean;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = scrollRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [turns, active]);

  return (
    <div
      ref={scrollRef}
      className="mt-2 min-h-0 flex-1 overflow-y-auto overscroll-none"
    >
      <div className="mx-auto w-full max-w-[68ch] px-6 pb-10">
        {!connected ? (
          <div className="mt-8 border-t border-stroke/50 pt-5">
            <p className="text-[13px] text-content/60">Questions are disabled.</p>
            <p className="mt-2 max-w-[54ch] text-[12px] leading-relaxed text-content/35">
              {disabledReason} Your documents are indexed locally and ready
              when a provider is attached in the dock.
            </p>
          </div>
        ) : turns.length === 0 ? (
          <p className="mt-8 border-t border-stroke/50 pt-5 text-[12.5px] leading-relaxed text-content/30">
            Ask about a definition, a provision or a worked example. quireth
            answers from the documents in this course and shows the pages it
            used.
          </p>
        ) : null}

        {turns.map((turn) => (
          <article key={turn.id} className="mt-8 first:mt-4">
            <p className="text-[10.5px] font-medium tracking-[0.1em] text-content/30 uppercase">
              You
            </p>
            <p className="mt-1 whitespace-pre-wrap text-[13px] leading-relaxed text-content/85">
              {turn.question}
            </p>

            <div className="mt-4 border-l border-stroke pl-3.5">
              <p className="text-[10.5px] font-medium tracking-[0.1em] text-content/30 uppercase">
                quireth
              </p>
              {turn.answer ? (
                <p className="mt-1 whitespace-pre-wrap text-[13.5px] leading-[1.7] text-content/75">
                  {turn.answer}
                  {turn.status === "streaming" ? (
                    <span
                      aria-hidden="true"
                      className="ml-0.5 inline-block h-[0.95em] w-px animate-pulse bg-content/40 align-[-0.12em]"
                    />
                  ) : null}
                </p>
              ) : turn.status === "streaming" ? (
                <p className="mt-1 text-[13.5px] text-content/25">…</p>
              ) : null}

              {turn.error ? (
                <p className="mt-2 text-[12px] leading-relaxed text-content/50">
                  {turn.error}
                </p>
              ) : null}

              {turn.citations.length > 0 ? (
                <div className="mt-4">
                  <p className="mb-1.5 text-[10.5px] font-medium tracking-[0.1em] text-content/30 uppercase">
                    Sources
                  </p>
                  <CitationList citations={turn.citations} />
                </div>
              ) : turn.searched && turn.status === "done" ? (
                <p className="mt-3 text-[11px] text-content/30">
                  No page in this course matched the question.
                </p>
              ) : null}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
