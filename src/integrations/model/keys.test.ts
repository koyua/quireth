import { describe, expect, it } from "vitest";
import {
  deleteModelKey,
  getModelKey,
  hasModelKey,
  setModelKey,
} from "./keys";

describe("keys without a desktop shell", () => {
  it("round-trips a key in memory for the tab's lifetime", async () => {
    expect(await hasModelKey("zai")).toBe(false);
    await setModelKey("zai", "  sk-test  ");
    expect(await hasModelKey("zai")).toBe(true);
    expect(await getModelKey("zai")).toBe("sk-test");

    await deleteModelKey("zai");
    expect(await hasModelKey("zai")).toBe(false);
    expect(await getModelKey("zai")).toBeNull();
  });

  it("refuses an empty key", async () => {
    await expect(setModelKey("zai", "   ")).rejects.toThrow("empty");
  });

  it("keeps providers apart", async () => {
    await setModelKey("zai", "one");
    await setModelKey("groq", "two");
    expect(await getModelKey("zai")).toBe("one");
    expect(await getModelKey("groq")).toBe("two");
    await deleteModelKey("zai");
    await deleteModelKey("groq");
  });
});
