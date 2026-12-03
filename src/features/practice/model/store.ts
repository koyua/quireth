import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import { scoreOf, type PracticeCard } from "./fsrs";
import type { GradeResult } from "./types";

/**
 * Practice state is local and disposable: cards schedule the queue, attempts
 * keep the graded feedback the learner was shown, history rolls the scores up
 * per question. Losing it costs revision progress, never the course itself.
 */

export type PracticeAttempt = {
  id: string;
  questionId: string;
  at: number;
  result: GradeResult;
};

/** Rolling per-question record. The queue can rank a question without its card. */
export type QuestionHistory = {
  questionId: string;
  attempts: number;
  /** Score ratios, oldest first, capped at HISTORY_LIMIT. */
  scores: number[];
  /** Mean of the most recent ROLLING_WINDOW scores. */
  rollingScore: number;
  bestScore: number;
  lastScore: number;
  lastAt: number;
};

export interface PracticeSchema extends DBSchema {
  cards: { key: string; value: PracticeCard };
  attempts: {
    key: string;
    value: PracticeAttempt;
    indexes: { "by-question": string; "by-time": number };
  };
  history: { key: string; value: QuestionHistory };
}

export type PracticeDb = IDBPDatabase<PracticeSchema>;

const DB_NAME = "quireth.practice";
const DB_VERSION = 1;
const HISTORY_LIMIT = 10;
const ROLLING_WINDOW = 3;

let handle: Promise<PracticeDb> | null = null;

/**
 * One connection for the app. A failed open is not cached, so a transient
 * IndexedDB failure can be retried instead of poisoning the session.
 */
export async function open(): Promise<PracticeDb> {
  handle ??= openDB<PracticeSchema>(DB_NAME, DB_VERSION, {
    upgrade(database) {
      database.createObjectStore("cards", { keyPath: "questionId" });
      const attempts = database.createObjectStore("attempts", { keyPath: "id" });
      attempts.createIndex("by-question", "questionId");
      attempts.createIndex("by-time", "at");
      database.createObjectStore("history", { keyPath: "questionId" });
    },
  }).catch((error: unknown) => {
    handle = null;
    throw error;
  });
  return handle;
}

export async function saveCard(
  database: PracticeDb,
  card: PracticeCard,
): Promise<void> {
  await database.put("cards", card);
}

/** Every card, soonest due first, with a stable tie-break for the queue. */
export async function getCards(database: PracticeDb): Promise<PracticeCard[]> {
  const cards = await database.getAll("cards");
  return cards.sort((a, b) => {
    const due = a.scheduling.due.getTime() - b.scheduling.due.getTime();
    return due !== 0 ? due : a.questionId.localeCompare(b.questionId);
  });
}

export async function getHistory(
  database: PracticeDb,
  questionId: string,
): Promise<QuestionHistory | null> {
  return (await database.get("history", questionId)) ?? null;
}

/** Attempts for one question, newest first. */
export async function getAttempts(
  database: PracticeDb,
  questionId: string,
  limit = 20,
): Promise<PracticeAttempt[]> {
  const attempts = await database.getAllFromIndex(
    "attempts",
    "by-question",
    questionId,
  );
  return attempts
    .sort((a, b) => b.at - a.at)
    .slice(0, Math.max(0, Math.floor(limit)));
}

/**
 * Record one graded attempt and roll its score into the question's history in
 * a single transaction. If either write fails, neither lands.
 */
export async function saveAttempt(
  database: PracticeDb,
  attempt: PracticeAttempt,
): Promise<QuestionHistory> {
  const transaction = database.transaction(
    ["attempts", "history"],
    "readwrite",
  );
  await transaction.objectStore("attempts").add(attempt);
  const history = transaction.objectStore("history");
  const previous = await history.get(attempt.questionId);
  const next = recordAttempt(previous, attempt);
  await history.put(next);
  await transaction.done;
  return next;
}

function recordAttempt(
  previous: QuestionHistory | undefined,
  attempt: PracticeAttempt,
): QuestionHistory {
  const score = scoreOf(attempt.result);
  const scores = [...(previous?.scores ?? []), score].slice(-HISTORY_LIMIT);
  const recent = scores.slice(-ROLLING_WINDOW);
  return {
    questionId: attempt.questionId,
    attempts: (previous?.attempts ?? 0) + 1,
    scores,
    rollingScore:
      recent.reduce((sum, value) => sum + value, 0) / recent.length,
    bestScore: Math.max(previous?.bestScore ?? 0, score),
    lastScore: score,
    lastAt: attempt.at,
  };
}
