import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { installFakeIndexedDb } from "../../../testing/fakeIdb";
import { validLesson } from "./testLesson";

/**
 * The library keeps module state on purpose, so a "restart" in a test is
 * `vi.resetModules` plus a fresh import. The fake IndexedDB is global and
 * survives that, exactly as the real one survives a reload.
 */

beforeAll(() => {
  installFakeIndexedDb();
});

async function freshLibrary() {
  vi.resetModules();
  return import("./library");
}

async function clearDatabase() {
  vi.resetModules();
  const { open } = await import("./store");
  const db = await open();
  await db.clear("lessons");
}

async function waitForRow(courseId: string): Promise<boolean> {
  const { open } = await import("./store");
  const db = await open();
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const row = await db.get("lessons", courseId);
    if (row) return true;
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  return false;
}

beforeEach(async () => {
  await clearDatabase();
});

describe("lesson library", () => {
  it("renders from memory and writes through to IndexedDB", async () => {
    const library = await freshLibrary();
    const lesson = validLesson();

    library.setLesson("course-1", lesson);
    expect(library.lessonFor("course-1")).toEqual(lesson);
    expect(await waitForRow("course-1")).toBe(true);
  });

  it("reloads a saved lesson after a restart", async () => {
    const lesson = validLesson();
    const first = await freshLibrary();
    first.setLesson("course-1", lesson);
    await waitForRow("course-1");

    const second = await freshLibrary();
    expect(second.lessonFor("course-1")).toBeNull();
    await second.hydrateLessons();
    expect(second.lessonFor("course-1")).toEqual(lesson);
  });

  it("drops a stored lesson the schema no longer understands", async () => {
    const { open, saveLesson } = await import("./store");
    const db = await open();
    await saveLesson(db, "old", { title: "a lesson from an older build" } as never);

    const library = await freshLibrary();
    await library.hydrateLessons();

    expect(library.lessonFor("old")).toBeNull();
    // The bad row is removed rather than rewritten, so the next load is clean.
    for (let attempt = 0; attempt < 100; attempt += 1) {
      if (!(await db.get("lessons", "old"))) break;
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
    expect(await db.get("lessons", "old")).toBeUndefined();
  });

  it("removes a cleared lesson from disk too", async () => {
    const first = await freshLibrary();
    first.setLesson("course-1", validLesson());
    await waitForRow("course-1");

    first.clearLesson("course-1");
    expect(first.lessonFor("course-1")).toBeNull();

    const second = await freshLibrary();
    await second.hydrateLessons();
    expect(second.lessonFor("course-1")).toBeNull();
  });

  it("notifies subscribers once when hydration fills the store", async () => {
    const writer = await freshLibrary();
    writer.setLesson("course-1", validLesson());
    await waitForRow("course-1");

    const library = await freshLibrary();
    let notifications = 0;
    library.subscribeLessons(() => {
      notifications += 1;
    });
    await library.hydrateLessons();

    expect(notifications).toBe(1);
  });
});
