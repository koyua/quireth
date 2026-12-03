import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { newCard } from "./fsrs";
import {
  getAttempts,
  getCards,
  getHistory,
  open,
  saveAttempt,
  saveCard,
  type PracticeDb,
} from "./store";
import { installFakeIndexedDb } from "../../../testing/fakeIdb";
import type { GradeResult } from "./types";

function grade(questionId: string, score: number): GradeResult {
  return {
    questionId,
    totalAwarded: score * 4,
    totalAvailable: 4,
    awards: [],
    missedPoints: [],
    citationIssues: [],
    verdict: score >= 0.6 ? "pass" : score >= 0.4 ? "borderline" : "fail",
  };
}

let db: PracticeDb;

beforeAll(async () => {
  installFakeIndexedDb();
  db = await open();
});

beforeEach(async () => {
  const transaction = db.transaction(
    ["cards", "attempts", "history"],
    "readwrite",
  );
  await Promise.all([
    transaction.objectStore("cards").clear(),
    transaction.objectStore("attempts").clear(),
    transaction.objectStore("history").clear(),
  ]);
  await transaction.done;
});

describe("practice store", () => {
  it("creates the versioned schema", () => {
    expect(db.objectStoreNames.contains("cards")).toBe(true);
    expect(db.objectStoreNames.contains("attempts")).toBe(true);
    expect(db.objectStoreNames.contains("history")).toBe(true);
  });

  it("round-trips a card with its Dates intact", async () => {
    const card = newCard("q1", new Date("2026-01-01T00:00:00Z"));
    await saveCard(db, card);
    const cards = await getCards(db);
    expect(cards).toHaveLength(1);
    expect(cards[0].questionId).toBe("q1");
    expect(cards[0].scheduling.due).toBeInstanceOf(Date);
    expect(cards[0].scheduling.due.toISOString()).toBe(
      "2026-01-01T00:00:00.000Z",
    );
  });

  it("orders cards by due date", async () => {
    await saveCard(db, newCard("late", new Date("2026-02-01T00:00:00Z")));
    await saveCard(db, newCard("soon", new Date("2026-01-02T00:00:00Z")));
    expect((await getCards(db)).map((card) => card.questionId)).toEqual([
      "soon",
      "late",
    ]);
  });

  it("writes an attempt and its history in one transaction", async () => {
    const history = await saveAttempt(db, {
      id: "a1",
      questionId: "q1",
      at: 1_000,
      result: grade("q1", 0.5),
    });
    expect(history).toEqual({
      questionId: "q1",
      attempts: 1,
      scores: [0.5],
      rollingScore: 0.5,
      bestScore: 0.5,
      lastScore: 0.5,
      lastAt: 1_000,
    });
    expect(await getHistory(db, "q1")).toEqual(history);
    expect(await getHistory(db, "missing")).toBeNull();
  });

  it("rolls the last three scores and keeps the best", async () => {
    const scores = [0, 0.5, 1];
    for (const [index, score] of scores.entries()) {
      await saveAttempt(db, {
        id: `a${index}`,
        questionId: "q1",
        at: 1_000 + index,
        result: grade("q1", score),
      });
    }
    const history = await getHistory(db, "q1");
    expect(history).toMatchObject({
      attempts: 3,
      scores: [0, 0.5, 1],
      rollingScore: 0.5,
      bestScore: 1,
      lastScore: 1,
    });
  });

  it("caps stored scores at ten while the count keeps rising", async () => {
    for (let index = 0; index < 12; index += 1) {
      await saveAttempt(db, {
        id: `a${index}`,
        questionId: "q1",
        at: index,
        result: grade("q1", index === 11 ? 1 : 0),
      });
    }
    const history = await getHistory(db, "q1");
    expect(history?.attempts).toBe(12);
    expect(history?.scores).toHaveLength(10);
    expect(history?.scores.at(-1)).toBe(1);
  });

  it("returns attempts newest first, honouring the limit", async () => {
    await saveAttempt(db, {
      id: "old",
      questionId: "q1",
      at: 1_000,
      result: grade("q1", 0),
    });
    await saveAttempt(db, {
      id: "new",
      questionId: "q1",
      at: 2_000,
      result: grade("q1", 1),
    });
    const attempts = await getAttempts(db, "q1");
    expect(attempts.map((attempt) => attempt.id)).toEqual(["new", "old"]);
    expect(await getAttempts(db, "q1", 1)).toHaveLength(1);
    expect(await getAttempts(db, "q1", 0)).toHaveLength(0);
  });

  it("rejects a duplicate attempt id", async () => {
    const attempt = {
      id: "a1",
      questionId: "q1",
      at: 1_000,
      result: grade("q1", 0.5),
    };
    await saveAttempt(db, attempt);
    await expect(saveAttempt(db, attempt)).rejects.toThrow();
  });
});
