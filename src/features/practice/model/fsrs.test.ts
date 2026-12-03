import { Rating } from "ts-fsrs";
import { describe, expect, it } from "vitest";
import {
  dueQuestions,
  newCard,
  ratingForGrade,
  ratingForScore,
  recentScore,
  reviewCard,
  scoreOf,
} from "./fsrs";
import type { GradeResult } from "./types";

const NOW = new Date("2026-01-01T00:00:00Z");

function grade(awarded: number, available = 10): GradeResult {
  return {
    questionId: "q1",
    totalAwarded: awarded,
    totalAvailable: available,
    awards: [],
    missedPoints: [],
    citationIssues: [],
    verdict: "fail",
  };
}

describe("newCard", () => {
  it("starts due immediately with no score history", () => {
    const card = newCard("q1", NOW);
    expect(card.questionId).toBe("q1");
    expect(card.scheduling.due.getTime()).toBe(NOW.getTime());
    expect(card.scores).toEqual([]);
    expect(card.lastReviewedAt).toBeNull();
  });
});

describe("scoreOf", () => {
  it("returns the awarded share, clamped to 0..1", () => {
    expect(scoreOf(grade(5))).toBe(0.5);
    expect(scoreOf(grade(12))).toBe(1);
    expect(scoreOf(grade(-2))).toBe(0);
  });

  it("returns zero when the scheme has no marks", () => {
    expect(scoreOf({ totalAwarded: 3, totalAvailable: 0 })).toBe(0);
  });
});

describe("ratingForScore", () => {
  it("maps the score ratio onto the four FSRS ratings", () => {
    const cases: [number, Rating][] = [
      [0, Rating.Again],
      [0.39, Rating.Again],
      [0.4, Rating.Hard],
      [0.59, Rating.Hard],
      [0.6, Rating.Good],
      [0.84, Rating.Good],
      [0.85, Rating.Easy],
      [1, Rating.Easy],
    ];
    for (const [score, rating] of cases) {
      expect(ratingForScore(score)).toBe(rating);
    }
  });

  it("treats a non-finite score as a fail", () => {
    expect(ratingForScore(Number.NaN)).toBe(Rating.Again);
  });

  it("maps a grade result by its recomputed ratio", () => {
    expect(ratingForGrade(grade(3))).toBe(Rating.Again);
    expect(ratingForGrade(grade(5))).toBe(Rating.Hard);
    expect(ratingForGrade(grade(7))).toBe(Rating.Good);
    expect(ratingForGrade(grade(9))).toBe(Rating.Easy);
  });
});

describe("reviewCard", () => {
  it("updates the schedule and records the score", () => {
    const card = newCard("q1", NOW);
    const outcome = reviewCard(card, grade(9), NOW);
    expect(outcome.rating).toBe(Rating.Easy);
    expect(outcome.card.scores).toEqual([0.9]);
    expect(outcome.card.lastReviewedAt).toBe(NOW.getTime());
    expect(outcome.due).toEqual(outcome.card.scheduling.due);
    expect(outcome.due.getTime()).toBeGreaterThan(NOW.getTime());
  });

  it("does not mutate the card it was given", () => {
    const card = newCard("q1", NOW);
    reviewCard(card, grade(5), NOW);
    expect(card.scores).toEqual([]);
    expect(card.scheduling.reps).toBe(0);
    expect(card.lastReviewedAt).toBeNull();
  });

  it("keeps only the five most recent scores", () => {
    const card = {
      ...newCard("q1", NOW),
      scores: [0.1, 0.2, 0.3, 0.4, 0.5],
    };
    const outcome = reviewCard(card, grade(6), NOW);
    expect(outcome.card.scores).toEqual([0.2, 0.3, 0.4, 0.5, 0.6]);
  });

  it("schedules a failed attempt sooner than a near-perfect one", () => {
    const failed = reviewCard(newCard("q1", NOW), grade(2), NOW);
    const passed = reviewCard(newCard("q1", NOW), grade(10), NOW);
    expect(failed.due.getTime()).toBeLessThan(passed.due.getTime());
  });
});

describe("recentScore", () => {
  it("is null before the first attempt", () => {
    expect(recentScore(newCard("q1", NOW))).toBeNull();
  });

  it("averages the recorded scores", () => {
    const card = { ...newCard("q1", NOW), scores: [0.2, 0.5, 0.8] };
    expect(recentScore(card)).toBeCloseTo(0.5);
  });
});

describe("dueQuestions", () => {
  const past = new Date("2025-12-31T00:00:00Z");
  const future = new Date("2026-01-02T00:00:00Z");

  it("returns due cards by date and excludes future ones", () => {
    const cards = [
      newCard("later", NOW),
      newCard("earlier", past),
      newCard("future", future),
    ];
    expect(dueQuestions(cards, NOW).map((card) => card.questionId)).toEqual([
      "earlier",
      "later",
    ]);
  });

  it("ranks a weaker recent score first at the same due time", () => {
    const cards = [
      { ...newCard("weak", NOW), scores: [0.3] },
      { ...newCard("strong", NOW), scores: [0.9] },
      newCard("fresh", NOW),
    ];
    expect(dueQuestions(cards, NOW).map((card) => card.questionId)).toEqual([
      "fresh",
      "weak",
      "strong",
    ]);
  });

  it("honours the limit", () => {
    const cards = [newCard("a", past), newCard("b", past)];
    expect(dueQuestions(cards, NOW, 1)).toHaveLength(1);
    expect(dueQuestions(cards, NOW, 0)).toEqual([]);
  });

  it("does not reorder the caller's array", () => {
    const cards = [newCard("b", past), newCard("a", past)];
    dueQuestions(cards, NOW);
    expect(cards.map((card) => card.questionId)).toEqual(["b", "a"]);
  });
});
