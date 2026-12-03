/**
 * The selected course is the one piece of UI state worth surviving a restart.
 * It lives in localStorage rather than IndexedDB because it is a preference,
 * not course content, and losing it must never cost anything but a click.
 */
export const SELECTED_COURSE_KEY = "quireth.selected-course";

type Readable = Pick<Storage, "getItem">;
type Writable = Pick<Storage, "setItem" | "removeItem">;

export function localStore(): (Readable & Writable) | null {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readStoredCourseId(
  store: Readable | null = localStore(),
): string | null {
  if (!store) return null;
  try {
    const value = store.getItem(SELECTED_COURSE_KEY)?.trim();
    return value ? value : null;
  } catch {
    return null;
  }
}

export function writeStoredCourseId(
  store: Writable | null,
  courseId: string | null,
): void {
  if (!store) return;
  try {
    if (courseId) store.setItem(SELECTED_COURSE_KEY, courseId);
    else store.removeItem(SELECTED_COURSE_KEY);
  } catch {
    // A full or blocked storage area is not worth interrupting the learner.
  }
}
