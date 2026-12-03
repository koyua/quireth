import { useEffect, useMemo, useRef, useState } from "react";
import { newCard, reviewCard, type PracticeCard } from "../model/fsrs";
import { getCards, open, saveAttempt, saveCard } from "../model/store";
import type { GradeResult, Question, SourceRef } from "../model/types";

/**
 * The marking call, injected by the app layer. The screen never reaches for a
 * model itself, so it renders with `gradeAnswer` absent and says why instead of
 * pretending a marker exists.
 */
export type GradeAnswer = (input: {
  question: Question;
  answer: string;
  sourceChunks: readonly SourceRef[];
}) => Promise<GradeResult>;

export type QueueEntry = {
  question: Question;
  /** The stored card, or a fresh card due now when the question is untouched. */
  card: PracticeCard;
};

export type GradedAttempt = {
  question: Question;
  result: GradeResult;
  at: number;
};

export type PracticeSession = {
  loading: boolean;
  /** The clock reading this render used, so every pane agrees on "now". */
  now: Date;
  items: QueueEntry[];
  due: QueueEntry[];
  later: QueueEntry[];
  current: Question | null;
  next: QueueEntry | null;
  result: GradedAttempt | null;
  pending: boolean;
  gradingError: string | null;
  storageError: string | null;
  select: (questionId: string) => void;
  grade: (answer: string) => Promise<boolean>;
  clearResult: () => void;
};

function messageOf(cause: unknown, fallback: string): string {
  return cause instanceof Error && cause.message ? cause.message : fallback;
}

function systemClock(): Date {
  return new Date();
}

/** Every question with its schedule, soonest due first. Untouched = due now. */
function withCards(
  questions: readonly Question[],
  cards: readonly PracticeCard[],
  at: Date,
): QueueEntry[] {
  const stored = new Map(cards.map((card) => [card.questionId, card]));
  return questions
    .map((question) => ({
      question,
      card: stored.get(question.id) ?? newCard(question.id, at),
    }))
    .sort((a, b) => {
      const due = a.card.scheduling.due.getTime() - b.card.scheduling.due.getTime();
      return due !== 0 ? due : a.question.id.localeCompare(b.question.id);
    });
}

/** A short label for a due date. Exact dates stay in the row's title. */
export function dueLabel(due: Date, now: Date): string {
  const remaining = due.getTime() - now.getTime();
  if (!Number.isFinite(remaining) || remaining <= 60_000) return "now";
  const minutes = Math.round(remaining / 60_000);
  if (minutes < 60) return `in ${minutes}m`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `in ${hours}h`;
  const days = Math.round(hours / 24);
  if (days <= 7) return `in ${days}d`;
  return due.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/**
 * The practice session: stored cards merged with the questions this course
 * offers, the current question, and one grading action that writes both the
 * attempt and its next due date.
 */
export function usePractice({
  courseId,
  questions,
  gradeAnswer,
  onSchedule,
  now = systemClock,
}: {
  courseId: string;
  questions: readonly Question[];
  gradeAnswer?: GradeAnswer;
  onSchedule?: (card: PracticeCard) => void;
  now?: () => Date;
}): PracticeSession {
  const [cards, setCards] = useState<readonly PracticeCard[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [result, setResult] = useState<GradedAttempt | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [gradingError, setGradingError] = useState<string | null>(null);
  const [storageError, setStorageError] = useState<string | null>(null);
  const pendingRef = useRef(false);
  const attemptSeq = useRef(0);

  useEffect(() => {
    let live = true;
    setLoading(true);
    setStorageError(null);
    setResult(null);
    setSelectedId(null);
    open()
      .then((database) => getCards(database))
      .then((stored) => {
        if (!live) return;
        setCards(stored);
        setLoading(false);
      })
      .catch((cause: unknown) => {
        if (!live) return;
        setStorageError(
          messageOf(cause, "Could not read practice history from this device."),
        );
        setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [courseId]);

  const at = now();
  const atTime = at.getTime();
  // `at` is a reading, not state; its millisecond value is the dependency.
  const items = useMemo(
    () => withCards(questions, cards, at),
    [questions, cards, atTime],
  );
  const due: QueueEntry[] = [];
  const later: QueueEntry[] = [];
  for (const item of items) {
    (item.card.scheduling.due.getTime() <= atTime ? due : later).push(item);
  }

  const selected = selectedId
    ? (questions.find((question) => question.id === selectedId) ?? null)
    : null;
  const current = selected ?? due[0]?.question ?? null;

  function select(questionId: string) {
    setSelectedId(
      questions.some((question) => question.id === questionId) ? questionId : null,
    );
    setGradingError(null);
  }

  function clearResult() {
    setResult(null);
    setGradingError(null);
    setSelectedId(null);
  }

  async function grade(answer: string): Promise<boolean> {
    const question = current;
    const text = answer.trim();
    if (!question || pendingRef.current) return false;
    if (!gradeAnswer) {
      setGradingError("The model is not connected yet.");
      return false;
    }
    if (!text) {
      setGradingError("Write an answer before submitting.");
      return false;
    }

    pendingRef.current = true;
    setPending(true);
    setGradingError(null);
    try {
      const marked = await gradeAnswer({
        question,
        answer: text,
        sourceChunks: question.cites,
      });
      const atMs = now().getTime();
      const base =
        cards.find((card) => card.questionId === question.id) ??
        newCard(question.id, new Date(atMs));
      const reviewed = reviewCard(base, marked, new Date(atMs));

      setCards((previous) => [
        ...previous.filter((card) => card.questionId !== question.id),
        reviewed.card,
      ]);
      setResult({ question, result: marked, at: atMs });
      setSelectedId(null);
      onSchedule?.(reviewed.card);

      try {
        const database = await open();
        await saveAttempt(database, {
          id: `${courseId}:${question.id}:${atMs}:${attemptSeq.current}`,
          questionId: question.id,
          at: atMs,
          result: marked,
        });
        attemptSeq.current += 1;
        await saveCard(database, reviewed.card);
      } catch (cause) {
        setGradingError(
          `Marked, but this attempt was not saved: ${messageOf(
            cause,
            "local storage refused the write.",
          )}`,
        );
      }
      return true;
    } catch (cause) {
      setGradingError(messageOf(cause, "The answer could not be marked."));
      return false;
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  }

  return {
    loading,
    now: at,
    items,
    due,
    later,
    current,
    next: due[0] ?? null,
    result,
    pending,
    gradingError,
    storageError,
    select,
    grade,
    clearResult,
  };
}
