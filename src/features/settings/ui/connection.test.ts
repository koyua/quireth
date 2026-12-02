import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../app/quireth/wiring", () => ({
  configureModel: vi.fn(),
}));

import { configureModel } from "../../../app/quireth/wiring";
import {
  chooseModel,
  chooseProvider,
  clearChoice,
  connectModel,
  loadChoice,
  modelsForProvider,
  PROVIDERS,
  PROVIDER_GROUPS,
  saveChoice,
  STORAGE_KEY,
} from "../model/connection";

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
    removeItem: (key: string) => {
      values.delete(key);
    },
  };
}

describe("model catalog", () => {
  it("swaps the model list when a provider is chosen", () => {
    const chosen = chooseProvider(null, "zai");

    expect(chosen?.providerId).toBe("zai");
    expect(chosen?.modelId).toBe(modelsForProvider("zai")[0].id);
    expect(modelsForProvider("zai")).not.toEqual(modelsForProvider("openai"));
  });

  it("refuses a model that belongs to another provider", () => {
    const chosen = chooseProvider(null, "zai");

    expect(chooseModel(chosen, "gpt-5.4")).toEqual(chosen);
  });

  it("keeps the chosen model when the same provider is picked again", () => {
    const start = chooseProvider(null, "zai");
    const moved = chooseModel(start, "glm-5.3");

    expect(chooseProvider(moved, "zai")).toEqual(moved);
    expect(chooseProvider(moved, "openai")?.modelId).toBe(
      modelsForProvider("openai")[0].id,
    );
  });

  it("files every provider under one of the three headings", () => {
    const groups = new Set(PROVIDER_GROUPS.map((group) => group.id));
    const ids = new Set<string>();

    for (const provider of PROVIDERS) {
      expect(groups.has(provider.group)).toBe(true);
      expect(ids.has(provider.id)).toBe(false);
      expect(provider.models.length).toBeGreaterThan(0);
      ids.add(provider.id);
    }
  });
});

describe("stored choice", () => {
  it("round-trips the provider and model through storage", () => {
    const storage = memoryStorage();
    const choice = { providerId: "zai", modelId: "glm-5.4" };

    saveChoice(choice, storage);
    expect(JSON.parse(storage.getItem(STORAGE_KEY) ?? "null")).toEqual(choice);
    expect(loadChoice(storage)).toEqual(choice);

    clearChoice(storage);
    expect(loadChoice(storage)).toBeNull();
  });

  it("ignores a stored pair pi could not run", () => {
    const storage = memoryStorage();
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({ providerId: "zai", modelId: "not-a-model" }),
    );

    expect(loadChoice(storage)).toBeNull();
  });
});

describe("app layer", () => {
  beforeEach(() => {
    vi.mocked(configureModel).mockClear();
  });

  it("hands the chosen model to configureModel as provider/model", () => {
    connectModel({ providerId: "zai", modelId: "glm-5.4" }, "/data/quireth");

    expect(configureModel).toHaveBeenCalledWith({
      modelId: "zai/glm-5.4",
      workingDir: "/data/quireth",
    });
  });

  it("clears the app layer when nothing is chosen", () => {
    connectModel(null, ".");

    expect(configureModel).toHaveBeenCalledWith({
      modelId: "",
      workingDir: ".",
    });
  });
});
