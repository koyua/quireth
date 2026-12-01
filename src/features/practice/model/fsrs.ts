import {
  createEmptyCard,
  fsrs,
  Rating,
  type Card,
  type Grade,
} from "ts-fsrs";
import type { GradeResult } from "./types";

/**
 * A question's scheduling state plus the scores of its recent attempts.
 * The score history lives here, not only in IndexedDB, so the queue can rank
 * cards without opening a second store per question.
 */
export type PracticeCard = {
  questionId: string;
  /** ts-fsrs state. `due` is the only field the queue reads. */
  scheduling: Card;
  /** Score ratios for recent attempts, oldest first. */
  scores: number[];
  lastReviewedAt: number | null;
};

export type ReviewedCard = {
  card: PracticeCard;
  due: Date;
  rating: Grade;
};

/** Marks below this are a fail on any CA/CS/CMA paper, so the card resets. */
const FAIL_RATIO = 0.4;
/** Marks below this are a scrape; the card advances but stays close. */
const HARD_RATIO = 0.6;
/** At or above this the learner owns the point, so the interval stretches. */
const EASY_RATIO = 0.85;
const SCORE_HISTORY = 5;

/**
 * ts-fsrs 6's async scheduler is built once and awaited; the compatibility
 * scheduler is sync and deterministic, which is what a review action needs.
 */
const scheduler = fsrs();

/** Awarded share of the scheme, clamped to 0..1. Never trusts a caller's total. */
export function scoreOf(
  result: Pick<GradeResult, "totalAwarded" | "totalAvailable">,
): number {
  if (!(result.totalAvailable > 0)) return 0;
  const ratio = result.totalAwarded / result.totalAvailable;
  if (!Number.isFinite(ratio)) return 0;
  return Math.min(1, Math.max(0, ratio));
}

/**
 * fail -> Again, under 60% -> Hard, under 85% -> Good, else Easy.
 * A blank-page answer that scores 55% should come back soon; one that scores
 * 90% has earned a longer gap.
 */
export function ratingForScore(score: number): Grade {
  if (!(score >= FAIL_RATIO)) return Rating.Again;
  if (score < HARD_RATIO) return Rating.Hard;
  if (score < EASY_RATIO) return Rating.Good;
  return Rating.Easy;
}

export function ratingForGrade(grade: GradeResult): Grade {
  return ratingForScore(scoreOf(grade));
}

/** A question enters the queue due immediately. */
export function newCard(questionId: string, now: Date): PracticeCard {
  return {
    questionId,
    scheduling: createEmptyCard(now),
    scores: [],
    lastReviewedAt: null,
  };
}

/** Mean of the card's recent scores; null until the first attempt. */
export function recentScore(card: PracticeCard): number | null {
  if (card.scores.length === 0) return null;
  const total = card.scores.reduce((sum, score) => sum + score, 0);
  return total / card.scores.length;
}

/**
 * Feed one graded attempt back into the schedule. The card is copied, never
 * mutated, because the caller may still be rendering the old attempt.
 */
export function reviewCard(
  card: PracticeCard,
  grade: GradeResult,
  now: Date,
): ReviewedCard {
  const rating = ratingForGrade(grade);
  const scheduled = scheduler.next(card.scheduling, now, rating);
  return {
    card: {
      questionId: card.questionId,
      scheduling: scheduled.card,
      scores: [...card.scores, scoreOf(grade)].slice(-SCORE_HISTORY),
      lastReviewedAt: now.getTime(),
    },
    due: scheduled.card.due,
    rating,
  };
}

/**
 * Due cards, soonest first; ties go to the weaker recent score so a question
 * the learner keeps failing surfaces before one they nearly own. New cards
 * (no score yet) come before both at the same due time.
 */
export function dueQuestions(
  cards: readonly PracticeCard[],
  now: Date,
  limit = Number.POSITIVE_INFINITY,
): PracticeCard[] {
  const at = now.getTime();
  return cards
    .filter((card) => card.scheduling.due.getTime() <= at)
    .sort((a, b) => {
      const due = a.scheduling.due.getTime() - b.scheduling.due.getTime();
      if (due !== 0) return due;
      const score = (recentScore(a) ?? -1) - (recentScore(b) ?? -1);
      if (score !== 0) return score;
      return a.questionId.localeCompare(b.questionId);
    })
    .slice(0, Math.max(0, Math.floor(limit)));
}
