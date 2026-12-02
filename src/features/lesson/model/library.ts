import { parseLesson } from "./parse";
import type { Lesson } from "./schema";
import {
  allLessons,
  deleteLesson,
  open,
  saveLesson,
  type LessonDb,
} from "./store";

/**
 * The lessons that have been generated, by course.
 *
 * Deliberately a module store and not React state: the loader, the lesson pane
 * and the practice surface all need the same lesson, and practice is a sibling
 * of the workspace rather than a child. Identity is stable until the lesson is
 * replaced, which is what `useSyncExternalStore` needs to avoid a render loop.
 *
 * The memory copy is the render source; IndexedDB is the durable one. Writing
 * is fire-and-forget so a slow disk never blocks a render, and a failed write
 * costs the next restart's copy, never the lesson on screen.
 */

const lessons = new Map<string, Lesson>();
const listeners = new Set<() => void>();

let database: LessonDb | null = null;
let hydration: Promise<void> | null = null;

function emit(): void {
  for (const listener of listeners) listener();
}

async function connect(): Promise<LessonDb | null> {
  if (database) return database;
  if (typeof indexedDB === "undefined") return null;
  try {
    database = await open();
    return database;
  } catch {
    return null;
  }
}

async function persist(courseId: string): Promise<void> {
  const lesson = lessons.get(courseId);
  if (!lesson) return;
  const handle = await connect();
  if (!handle) return;
  try {
    await saveLesson(handle, courseId, lesson);
  } catch {
    // The lesson is still on screen; only the durable copy is missing.
  }
}

async function forget(courseId: string): Promise<void> {
  const handle = await connect();
  if (!handle) return;
  try {
    await deleteLesson(handle, courseId);
  } catch {
    // Nothing to recover: the lesson is already gone from memory.
  }
}

/**
 * Read what a previous session saved. Called once at app start, before the
 * first lesson is requested. A row that no longer parses is dropped — the
 * schema is the contract, and a half-understood lesson is worse than none.
 */
export function hydrateLessons(): Promise<void> {
  hydration ??= (async () => {
    const handle = await connect();
    if (!handle) return;
    let stored;
    try {
      stored = await allLessons(handle);
    } catch {
      return;
    }
    let recovered = false;
    for (const row of stored) {
      try {
        lessons.set(row.courseId, parseLesson(row.lesson));
        recovered = true;
      } catch {
        void forget(row.courseId);
      }
    }
    if (recovered) emit();
  })();
  return hydration;
}

export function setLesson(courseId: string, lesson: Lesson): void {
  lessons.set(courseId, lesson);
  emit();
  void persist(courseId);
}

export function lessonFor(courseId: string | null | undefined): Lesson | null {
  if (!courseId) return null;
  return lessons.get(courseId) ?? null;
}

export function clearLesson(courseId: string): void {
  if (!lessons.delete(courseId)) return;
  emit();
  void forget(courseId);
}

export function subscribeLessons(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
