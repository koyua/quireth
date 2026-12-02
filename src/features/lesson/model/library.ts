import type { Lesson } from "./schema";

/**
 * The lessons that have been generated this session, by course.
 *
 * Deliberately a module store and not React state: the loader, the lesson pane
 * and the practice surface all need the same lesson, and practice is a sibling
 * of the workspace rather than a child. Identity is stable until the lesson is
 * replaced, which is what `useSyncExternalStore` needs to avoid a render loop.
 *
 * This does not survive a restart yet. Persisting it is a separate job with its
 * own decision — IndexedDB to match practice, or a file in the course folder to
 * match documents — so nothing here pretends it does.
 */

const lessons = new Map<string, Lesson>();
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

export function setLesson(courseId: string, lesson: Lesson): void {
  lessons.set(courseId, lesson);
  emit();
}

export function lessonFor(courseId: string | null | undefined): Lesson | null {
  if (!courseId) return null;
  return lessons.get(courseId) ?? null;
}

export function clearLesson(courseId: string): void {
  if (lessons.delete(courseId)) emit();
}

export function subscribeLessons(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
