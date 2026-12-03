import { useState } from "react";
import { PaneHeader } from "../../../shared/ui/PaneHeader";
import { SecondaryButton } from "../../../shared/ui/SecondaryButton";
import { Shimmer } from "../../../shared/ui/Shimmer";
import type { PracticeCard } from "../model/fsrs";
import type { Question } from "../model/types";
import { AnswerSheet } from "./AnswerSheet";
import { MarkedResult } from "./MarkedResult";
import { ReviewQueue } from "./ReviewQueue";
import { dueLabel, usePractice, type GradeAnswer } from "./usePractice";

export type PracticeTab = "queued" | "practice" | "review";

const TABS: readonly (readonly [PracticeTab, string])[] = [
  ["queued", "Queued"],
  ["practice", "Practice"],
  ["review", "Review"],
];

function Empty({
  title,
  body,
  action,
  onAction,
}: {
  title: string;
  body: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <div className="mx-auto w-full max-w-[68ch] px-6 py-12">
      <h2 className="text-[17px] leading-snug font-medium text-content/80">
        {title}
      </h2>
      <p className="mt-2 max-w-[52ch] text-[12.5px] leading-[1.75] text-content/45">
        {body}
      </p>
      {action && onAction ? (
        <div className="mt-5">
          <SecondaryButton onClick={onAction}>{action}</SecondaryButton>
        </div>
      ) : null}
    </div>
  );
}

export type PracticeWorkspaceProps = {
  courseId: string;
  /** The course's questions. Absent means the course has none yet. */
  questions?: readonly Question[];
  gradeAnswer?: GradeAnswer;
  onSchedule?: (card: PracticeCard) => void;
  /** Injectable clock; defaults to the system clock. */
  now?: () => Date;
};

/**
 * The practice surface: what is queued, the blank answer sheet, and the marked
 * sheet. It owns the tab and the selection only; scheduling and grading live in
 * `usePractice`, and the marking model arrives as a prop. With no marker the
 * sheet still renders and the submit stays disabled with a reason.
 */
export function PracticeWorkspace({
  courseId,
  questions = [],
  gradeAnswer,
  onSchedule,
  now,
}: PracticeWorkspaceProps) {
  const practice = usePractice({
    courseId,
    questions,
    gradeAnswer,
    onSchedule,
    now,
  });
  const [tab, setTab] = useState<PracticeTab>("queued");
  const disabledReason = gradeAnswer ? undefined : "The model is not connected yet.";

  async function submit(answer: string) {
    if (await practice.grade(answer)) setTab("review");
  }

  function start(questionId: string) {
    practice.select(questionId);
    setTab("practice");
  }

  function next() {
    practice.clearResult();
    setTab("practice");
  }

  const result = practice.result;
  const nextLater = practice.later[0];

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <div className="mx-auto w-full max-w-[68ch] shrink-0 px-6">
        <PaneHeader className="mt-2">
          <h1 className="text-[16px] leading-none font-medium tracking-tight text-content/90">
            Practice
          </h1>
          <span className="ml-auto text-[10.5px] text-content/30 tabular-nums">
            {practice.due.length} due · {practice.later.length} later
          </span>
        </PaneHeader>

        <nav
          aria-label="Practice views"
          className="mt-2 flex gap-5 border-b border-stroke/50"
        >
          {TABS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-current={tab === id ? "page" : undefined}
              onClick={() => setTab(id)}
              className={`-mb-px border-b pb-2 text-[11.5px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-content/40 ${
                tab === id
                  ? "border-content/55 text-content/90"
                  : "border-transparent text-content/35 hover:text-content/65"
              }`}
            >
              {label}
            </button>
          ))}
        </nav>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {practice.loading ? (
          <div className="mx-auto w-full max-w-[68ch] px-6 pt-10">
            <Shimmer className="text-[12px] text-content/35">
              Reading your practice record…
            </Shimmer>
          </div>
        ) : tab === "queued" ? (
          <div className="mx-auto w-full max-w-[68ch] px-6 pt-5 pb-10">
            {practice.storageError ? (
              <p className="mb-4 border-b border-stroke/50 pb-3 text-[11.5px] leading-relaxed text-content/50">
                {practice.storageError}
              </p>
            ) : null}
            <ReviewQueue
              items={practice.items}
              now={practice.now}
              activeId={practice.current?.id ?? null}
              onPractice={start}
            />
          </div>
        ) : tab === "practice" ? (
          practice.current ? (
            <AnswerSheet
              key={practice.current.id}
              question={practice.current}
              onSubmit={submit}
              pending={practice.pending}
              disabledReason={disabledReason}
              error={practice.gradingError}
            />
          ) : (
            <Empty
              title={
                questions.length === 0
                  ? "Nothing to practice yet."
                  : "Nothing is due right now."
              }
              body={
                questions.length === 0
                  ? "This course has no practice questions yet. Once questions are added, what is due appears here and each answer sets the next review."
                  : nextLater
                    ? `The next question comes back ${dueLabel(
                        nextLater.card.scheduling.due,
                        practice.now,
                      )}. You can still open it early from the queue.`
                    : "The queue is clear. Later questions come back on their own schedule."
              }
              action={questions.length > 0 ? "Open the queue" : undefined}
              onAction={() => setTab("queued")}
            />
          )
        ) : result ? (
          <MarkedResult
            question={result.question}
            result={result.result}
            notice={practice.gradingError}
            onNext={practice.next ? next : undefined}
            onQueue={() => setTab("queued")}
            onPracticeAgain={() => start(result.question.id)}
          />
        ) : (
          <Empty
            title="Nothing marked yet."
            body="Answer a question and the examiner's sheet appears here, point by point. A question with no attempt has no marked answer to show."
            action={questions.length > 0 ? "Open the queue" : undefined}
            onAction={() => setTab("queued")}
          />
        )}
      </div>
    </section>
  );
}
