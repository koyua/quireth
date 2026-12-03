import { describe, expect, it } from "vitest";
import {
  PROVIDERS,
  PROVIDER_GROUPS,
  findProvider,
  modelIdFor,
  modelsForProvider,
  providerModel,
  resolveModelId,
} from "./catalog";

describe("provider catalog", () => {
  it("files every provider under a group that exists", () => {
    const groups = new Set(PROVIDER_GROUPS.map((group) => group.id));
    const ids = new Set<string>();

    for (const provider of PROVIDERS) {
      expect(groups.has(provider.group)).toBe(true);
      expect(ids.has(provider.id)).toBe(false);
      expect(provider.models.length).toBeGreaterThan(0);
      expect(provider.baseUrl.startsWith("https://")).toBe(true);
      ids.add(provider.id);
    }
  });

  it("never lists the same model twice under one provider", () => {
    for (const provider of PROVIDERS) {
      const seen = new Set(provider.models.map((model) => model.id));
      expect(seen.size).toBe(provider.models.length);
    }
  });

  it("splits a model id at the first slash only", () => {
    expect(resolveModelId("openai/gpt-5.4-mini")).toMatchObject({
      provider: { id: "openai" },
      modelId: "gpt-5.4-mini",
    });
    expect(resolveModelId("openrouter/anthropic/claude-sonnet-latest")).toMatchObject({
      provider: { id: "openrouter" },
      modelId: "anthropic/claude-sonnet-latest",
    });
  });

  it("refuses a value that names no provider", () => {
    expect(resolveModelId("nope/gpt-5.4")).toBeNull();
    expect(resolveModelId("openai")).toBeNull();
    expect(resolveModelId("openai/")).toBeNull();
    expect(resolveModelId("/gpt-5.4")).toBeNull();
  });

  it("answers the lookup helpers from the catalog", () => {
    expect(findProvider("zai")?.name).toBe("Z.AI");
    expect(modelsForProvider("zai")[0].id).toBe("glm-5.4");
    expect(providerModel("zai", "glm-5.3")?.name).toBe("GLM-5.3");
    expect(providerModel("zai", "gpt-5.4")).toBeUndefined();
    expect(modelIdFor("zai", "glm-5.4")).toBe("zai/glm-5.4");
  });
});
