import { beforeEach, describe, expect, it, vi } from "vitest";
import { installFakeIndexedDb } from "../../../testing/fakeIdb";
import type { Pedagogy } from "./types";

const PEDAGOGY_KEY = "quireth.agent.pedagogy";

function mockLocalStorage(): Map<string, string> {
  const data = new Map<string, string>();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => {
        data.set(key, value);
      },
      removeItem: (key: string) => {
        data.delete(key);
      },
      clear: () => {
        data.clear();
      },
      key: (index: number) => [...data.keys()][index] ?? null,
      get length() {
        return data.size;
      },
    },
  });
  return data;
}

let store: typeof import("./store");

beforeEach(async () => {
  mockLocalStorage();
  installFakeIndexedDb();
  vi.resetModules();
  store = await import("./store");
});

describe("agent store", () => {
  it("creates one named agent on the first load and reuses it", async () => {
    const first = await store.loadAgent();
    expect(first.name).toBe(store.DEFAULT_AGENT_NAME);
    expect(first.name.trim().length).toBeGreaterThan(0);

    const second = await store.loadAgent();
    expect(second.id).toBe(first.id);
    expect(second.createdAt).toBe(first.createdAt);
  });

  it("returns the same record to a window that opens the database again", async () => {
    const first = await store.loadAgent();
    vi.resetModules();
    const reopened = await import("./store");
    const again = await reopened.loadAgent();
    expect(again.id).toBe(first.id);
    expect(again.name).toBe(first.name);
  });

  it("renames the one agent and refuses a blank name", async () => {
    const first = await store.loadAgent();
    const renamed = await store.renameAgent("  Acharya  ");
    expect(renamed.name).toBe("Acharya");
    expect(renamed.id).toBe(first.id);

    const reloaded = await store.loadAgent();
    expect(reloaded.name).toBe("Acharya");
    expect(reloaded.id).toBe(first.id);

    await expect(store.renameAgent("   ")).rejects.toThrow(/name/i);
    expect((await store.loadAgent()).name).toBe("Acharya");
  });

  it("merges pedagogy patches instead of replacing the whole choice", () => {
    const base = store.loadPedagogy();
    expect(base).toEqual(store.PEDAGOGY_DEFAULT);

    store.savePedagogy({ style: "direct" });
    const merged = store.savePedagogy({ strictness: "lenient" });
    expect(merged).toEqual({
      ...store.PEDAGOGY_DEFAULT,
      style: "direct",
      strictness: "lenient",
    });
    expect(merged.language).toBe(base.language);
    expect(merged.examTarget).toBe(base.examTarget);
  });

  it("keeps a merged pedagogy across a fresh module load", async () => {
    store.savePedagogy({ style: "worked-example", language: "hinglish" });
    vi.resetModules();
    const reopened = await import("./store");
    expect(reopened.loadPedagogy()).toEqual({
      ...reopened.PEDAGOGY_DEFAULT,
      style: "worked-example",
      language: "hinglish",
    });
  });

  it("ignores invalid patches and falls back field by field", () => {
    store.savePedagogy({ style: "socratic", examTarget: "  Semester 4 finals  " });
    const invalid = store.savePedagogy({
      style: "lecture" as Pedagogy["style"],
      examTarget: "   ",
    });
    expect(invalid.style).toBe("socratic");
    expect(invalid.examTarget).toBe("Semester 4 finals");

    localStorage.setItem(
      PEDAGOGY_KEY,
      JSON.stringify({ style: "direct", strictness: "harsh" }),
    );
    expect(store.loadPedagogy()).toEqual({
      ...store.PEDAGOGY_DEFAULT,
      style: "direct",
    });

    localStorage.setItem(PEDAGOGY_KEY, "{not json");
    expect(store.loadPedagogy()).toEqual(store.PEDAGOGY_DEFAULT);
  });
});
