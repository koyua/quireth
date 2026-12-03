import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { Lesson } from "./schema";

/**
 * Lessons are local and worth keeping: a generated lesson is the expensive
 * part of a study session, and losing it on restart means paying the provider
 * again for the same pages. IndexedDB, matching `practice/model/store.ts`, so
 * the two survive a restart together and practice has questions to draw from.
 *
 * The row keeps the parsed lesson, not the model's raw reply: the schema is
 * the contract, and a re-parse on load catches a lesson written by an older
 * build before it reaches a renderer that no longer understands it.
 */

export type StoredLesson = {
  courseId: string;
  lesson: Lesson;
  savedAt: number;
};

export interface LessonSchema extends DBSchema {
  lessons: { key: string; value: StoredLesson };
}

export type LessonDb = IDBPDatabase<LessonSchema>;

const DB_NAME = "quireth.lessons";
const DB_VERSION = 1;

let handle: Promise<LessonDb> | null = null;

/** One connection for the app; a failed open is retried rather than cached. */
export async function open(): Promise<LessonDb> {
  handle ??= openDB<LessonSchema>(DB_NAME, DB_VERSION, {
    upgrade(database) {
      database.createObjectStore("lessons", { keyPath: "courseId" });
    },
  }).catch((error: unknown) => {
    handle = null;
    throw error;
  });
  return handle;
}

export async function saveLesson(
  database: LessonDb,
  courseId: string,
  lesson: Lesson,
): Promise<void> {
  await database.put("lessons", { courseId, lesson, savedAt: Date.now() });
}

export async function allLessons(database: LessonDb): Promise<StoredLesson[]> {
  return database.getAll("lessons");
}

export async function deleteLesson(
  database: LessonDb,
  courseId: string,
): Promise<void> {
  await database.delete("lessons", courseId);
}
