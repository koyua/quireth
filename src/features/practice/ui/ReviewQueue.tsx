import { ChevronRight } from "../../../shared/ui/icons";
import type { QueueEntry } from "./usePractice";
import { dueLabel } from "./usePractice";

function lastScore(entry: QueueEntry): string | null {
  const scores = entry.card.scores;
  if (scores.length === 0) return null;
  return `last ${Math.round(scores[scores.length - 1] * 100)}%`;
}

function Row({
  entry,
  now,
  active,
  onPractice,
}: {
  entry: QueueEntry;
  now: Date;
  active: boolean;
  onPractice: (questionId: string) => void;
}) {
  const { question, card } = entry;
  const due = card.scheduling.due;
  const score = lastScore(entry);

  return (
    <li className="border-b border-stroke/50">
      <button
        type="button"
        data-question-id={question.id}
        aria-current={active ? "true" : undefined}
        onClick={() => onPractice(question.id)}
        className={`group grid w-full grid-cols-[52px_minmax(0,1fr)_auto] items-start gap-3 px-1 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-content/40 ${
          active ? "bg-content/[0.03]" : "hover:bg-content/[0.03]"
        }`}
      >
        <span
          title={due.toLocaleString()}
          className="pt-0.5 text-[10px] tracking-[0.04em] text-content/35 tabular-nums uppercase"
        >
          {dueLabel(due, now)}
        </span>
        <span className="min-w-0">
          <span className="line-clamp-2 block text-[12.5px] leading-snug text-content/85">
            {question.prompt}
          </span>
          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] text-content/30 tabular-nums">
            <span>
              {question.marks} {question.marks === 1 ? "mark" : "marks"}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {question.markingPoints.length}{" "}
              {question.markingPoints.length === 1 ? "point" : "points"}
            </span>
            {score ? (
              <>
                <span aria-hidden="true">·</span>
                <span>{score}</span>
              </>
            ) : (
              <>
                <span aria-hidden="true">·</span>
                <span>new</span>
              </>
            )}
          </span>
        </span>
        <ChevronRight className="mt-0.5 size-3.5 shrink-0 text-content/20 transition-colors group-hover:text-content/55" />
      </button>
    </li>
  );
}

/**
 * What is due now and what can wait. Every row opens the question in one click;
 * a later question can still be answered early, so its row is a door, not a
 * locked date.
 */
export function ReviewQueue({
  items,
  now,
  onPractice,
  activeId = null,
}: {
  items: readonly QueueEntry[];
  now: Date;
  onPractice: (questionId: string) => void;
  activeId?: string | null;
}) {
  const ordered = [...items].sort((a, b) => {
    const due = a.card.scheduling.due.getTime() - b.card.scheduling.due.getTime();
    return due !== 0 ? due : a.question.id.localeCompare(b.question.id);
  });
  const due = ordered.filter(
    (entry) => entry.card.scheduling.due.getTime() <= now.getTime(),
  );
  const later = ordered.filter(
    (entry) => entry.card.scheduling.due.getTime() > now.getTime(),
  );

  if (items.length === 0) {
    return (
      <div className="border-t border-stroke/50 pt-6">
        <p className="text-[12.5px] text-content/50">Nothing is queued.</p>
        <p className="mt-1.5 max-w-[52ch] text-[12px] leading-[1.7] text-content/35">
          This course has no practice questions yet. When it does, what is due
          appears here and each answer schedules the next review.
        </p>
      </div>
    );
  }

  return (
    <div>
      <section aria-labelledby="due-now">
        <div className="flex items-baseline justify-between gap-4">
          <h2
            id="due-now"
            className="text-[10.5px] font-medium tracking-[0.12em] text-content/35 uppercase"
          >
            Due now
          </h2>
          <span className="text-[10.5px] text-content/30 tabular-nums">
            {due.length}
          </span>
        </div>
        {due.length > 0 ? (
          <ul className="mt-2 border-t border-stroke/50">
            {due.map((entry) => (
              <Row
                key={entry.question.id}
                entry={entry}
                now={now}
                active={entry.question.id === activeId}
                onPractice={onPractice}
              />
            ))}
          </ul>
        ) : (
          <p className="mt-2 border-t border-stroke/50 pt-3 text-[12px] text-content/40">
            Nothing is due right now.
            {later[0]
              ? ` The next question comes back ${dueLabel(
                  later[0].card.scheduling.due,
                  now,
                )}.`
              : ""}
          </p>
        )}
      </section>

      {later.length > 0 ? (
        <section aria-labelledby="due-later" className="mt-8">
          <div className="flex items-baseline justify-between gap-4">
            <h2
              id="due-later"
              className="text-[10.5px] font-medium tracking-[0.12em] text-content/35 uppercase"
            >
              Later
            </h2>
            <span className="text-[10.5px] text-content/30 tabular-nums">
              {later.length}
            </span>
          </div>
          <ul className="mt-2 border-t border-stroke/50">
            {later.map((entry) => (
              <Row
                key={entry.question.id}
                entry={entry}
                now={now}
                active={entry.question.id === activeId}
                onPractice={onPractice}
              />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
