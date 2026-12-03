import { describe, expect, it } from "vitest";
import {
  SELECTED_COURSE_KEY,
  readStoredCourseId,
  writeStoredCourseId,
} from "./selection";

function fakeStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
    removeItem: (key: string) => {
      values.delete(key);
    },
    values,
  };
}

describe("readStoredCourseId", () => {
  it("returns null when there is no storage", () => {
    expect(readStoredCourseId(null)).toBeNull();
  });

  it("reads the saved course id", () => {
    const storage = fakeStorage({ [SELECTED_COURSE_KEY]: "course-42" });
    expect(readStoredCourseId(storage)).toBe("course-42");
  });

  it("trims and rejects an empty value", () => {
    const storage = fakeStorage({ [SELECTED_COURSE_KEY]: "   " });
    expect(readStoredCourseId(storage)).toBeNull();
  });

  it("survives a storage implementation that throws", () => {
    const hostile = {
      getItem: () => {
        throw new Error("denied");
      },
    };
    expect(readStoredCourseId(hostile)).toBeNull();
  });
});

describe("writeStoredCourseId", () => {
  it("stores the selection", () => {
    const storage = fakeStorage();
    writeStoredCourseId(storage, "course-7");
    expect(storage.values.get(SELECTED_COURSE_KEY)).toBe("course-7");
  });

  it("removes the key when nothing is selected", () => {
    const storage = fakeStorage({ [SELECTED_COURSE_KEY]: "course-7" });
    writeStoredCourseId(storage, null);
    expect(storage.values.has(SELECTED_COURSE_KEY)).toBe(false);
  });

  it("does not throw when storage is unavailable", () => {
    expect(() => writeStoredCourseId(null, "course-7")).not.toThrow();
  });
});
