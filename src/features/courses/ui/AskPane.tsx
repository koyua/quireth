import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { ArrowUp } from "../../../shared/ui/icons";
import { PaneHeader } from "../../../shared/ui/PaneHeader";
import { SecondaryButton } from "../../../shared/ui/SecondaryButton";
import { AskTranscript, type AskTurnRecord } from "./AskTranscript";
import type { Citation } from "./citations";

/** One completed exchange, in the form the composer can replay. */
export type AskTurnHistory = {
  question: string;
  answer: string;
};

/** Text deltas. The pane never learns which provider produced them. */
export type AskTurn = (
  question: string,
  history?: readonly AskTurnHistory[],
) => AsyncIterable<string>;

/**
 * The transcript up to the question being asked. Only finished answers join
 * it: a failed or half-streamed turn would teach the tutor a reply it never
 * gave.
 */
export function priorTurns(
  turns: readonly AskTurnRecord[],
): AskTurnHistory[] {
  return turns
    .filter((turn) => turn.status === "done" && turn.answer.trim().length > 0)
    .map((turn) => ({ question: turn.question, answer: turn.answer }));
}

/** Page-level sources for the question, in rank order. */
export type AskRetrieve = (
  question: string,
) => readonly Citation[] | Promise<readonly Citation[]>;

function messageOf(cause: unknown, fallback: string): string {
  return cause instanceof Error && cause.message ? cause.message : fallback;
}

/**
 * A question goes in, a cited answer comes back. The pane owns the transcript
 * and the disabled state; the parent owns retrieval and the model. With no
 * `runTurn` it says so and leaves the composer inert — it does not fake an
 * assistant that is not there.
 */
export function AskPane({
  runTurn,
  retrieve,
  citations = [],
  courseName,
  documentCount = 0,
  disabledReason = "The model is not connected yet.",
  hidden = false,
}: {
  runTurn?: AskTurn;
  retrieve?: AskRetrieve;
  citations?: readonly Citation[];
  courseName?: string;
  documentCount?: number;
  disabledReason?: string;
  /** Kept mounted while another tab is open so a stream is not thrown away. */
  hidden?: boolean;
}) {
  const [turns, setTurns] = useState<AskTurnRecord[]>([]);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const pendingRef = useRef(false);
  const nextId = useRef(0);
  const activeIterator = useRef<AsyncIterator<string> | null>(null);

  useEffect(() => {
    return () => {
      void activeIterator.current?.return?.();
    };
  }, []);

  function updateTurn(id: string, patch: Partial<AskTurnRecord>) {
    setTurns((previous) =>
      previous.map((turn) => (turn.id === id ? { ...turn, ...patch } : turn)),
    );
  }

  async function ask(question: string) {
    if (!runTurn || pendingRef.current) return;
    const text = question.trim();
    if (!text) return;

    const id = `turn-${nextId.current}`;
    nextId.current += 1;
    pendingRef.current = true;
    setPending(true);
    setDraft("");
    setTurns((previous) => [
      ...previous,
      {
        id,
        question: text,
        answer: "",
        citations: retrieve ? [] : citations,
        searched: Boolean(retrieve) || citations.length > 0,
        status: "streaming",
      },
    ]);

    const history = priorTurns(turns);

    try {
      if (retrieve) {
        try {
          const sources = await retrieve(text);
          updateTurn(id, { citations: sources });
        } catch (cause) {
          throw new Error(
            messageOf(cause, "Could not search this course for sources."),
          );
        }
      }

      const iterator = runTurn(text, history)[Symbol.asyncIterator]();
      activeIterator.current = iterator;
      for (;;) {
        const step = await iterator.next();
        if (step.done) break;
        const chunk = step.value;
        if (!chunk) continue;
        setTurns((previous) =>
          previous.map((turn) =>
            turn.id === id ? { ...turn, answer: turn.answer + chunk } : turn,
          ),
        );
      }
      updateTurn(id, { status: "done" });
    } catch (cause) {
      updateTurn(id, {
        status: "error",
        error: messageOf(cause, "The model did not answer."),
      });
    } finally {
      activeIterator.current = null;
      pendingRef.current = false;
      setPending(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void ask(draft);
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }

  const connected = Boolean(runTurn);

  return (
    <div
      className={`${
        hidden ? "hidden" : "flex"
      } min-h-0 flex-1 flex-col`}
    >
      <PaneHeader className="mx-auto h-auto w-full max-w-[68ch] px-6 pt-7 pb-3">
        <div className="min-w-0">
          <h2 className="text-[18px] leading-snug font-medium tracking-tight text-content/90">
            Ask your material
          </h2>
          <p className="mt-1 text-[11.5px] font-normal text-content/35">
            {documentCount} {documentCount === 1 ? "document" : "documents"}
            {courseName ? ` in ${courseName}` : ""} · answers cite their pages
          </p>
        </div>
      </PaneHeader>

      <AskTranscript
        turns={turns}
        connected={connected}
        disabledReason={disabledReason}
        active={!hidden}
      />

      <form
        onSubmit={submit}
        className="shrink-0 border-t border-stroke/50 bg-background-base"
      >
        <div className="mx-auto w-full max-w-[68ch] px-6 py-3.5">
          <div
            className={`flex items-end gap-2 rounded-lg border border-stroke/80 px-3 py-2 transition-colors focus-within:border-content/20 ${
              connected ? "" : "opacity-55"
            }`}
          >
            <textarea
              rows={2}
              aria-label="Ask about your material"
              value={draft}
              disabled={!connected}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={onKeyDown}
              placeholder={
                connected
                  ? "Ask about a provision, a formula, a page…"
                  : "Available once a model is connected"
              }
              className="max-h-40 min-h-[38px] flex-1 resize-none bg-transparent text-[13px] leading-relaxed text-content outline-none placeholder:text-content/25 disabled:cursor-default"
            />
            <SecondaryButton
              type="submit"
              disabled={!connected || pending || !draft.trim()}
              aria-label="Ask"
            >
              <ArrowUp className="size-3.5" />
            </SecondaryButton>
          </div>
          <p className="mt-1.5 text-[10px] text-content/25">
            {connected
              ? "Enter to ask · Shift+Enter for a new line"
              : disabledReason}
          </p>
        </div>
      </form>
    </div>
  );
}
