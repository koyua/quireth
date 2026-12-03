import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { installFakeIndexedDb } from "../../../testing/fakeIdb";
import { allLessons, deleteLesson, open, saveLesson, type LessonDb } from "./store";
import { validLesson } from "./testLesson";

let db: LessonDb;

beforeAll(async () => {
  installFakeIndexedDb();
  db = await open();
});

beforeEach(async () => {
  await db.clear("lessons");
});

describe("lesson store", () => {
  it("saves a lesson and reads it back by course", async () => {
    const lesson = validLesson();
    await saveLesson(db, "course-1", lesson);

    const stored = await allLessons(db);
    expect(stored).toHaveLength(1);
    expect(stored[0].courseId).toBe("course-1");
    expect(stored[0].lesson).toEqual(lesson);
    expect(stored[0].savedAt).toBeGreaterThan(0);
  });

  it("replaces the lesson for a course instead of adding a second", async () => {
    await saveLesson(db, "course-1", validLesson());
    const changed = validLesson();
    changed.title = "A better lesson";
    await saveLesson(db, "course-1", changed);

    const stored = await allLessons(db);
    expect(stored).toHaveLength(1);
    expect(stored[0].lesson.title).toBe("A better lesson");
  });

  it("keeps courses apart and deletes one without the other", async () => {
    await saveLesson(db, "course-1", validLesson());
    await saveLesson(db, "course-2", validLesson());

    await deleteLesson(db, "course-1");
    const stored = await allLessons(db);
    expect(stored.map((row) => row.courseId)).toEqual(["course-2"]);
  });
});
