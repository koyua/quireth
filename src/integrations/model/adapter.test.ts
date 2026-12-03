import { describe, expect, it } from "vitest";
import { createAdapter } from "./adapter";

describe("createAdapter", () => {
  it("builds the adapter the protocol names", () => {
    for (const protocol of ["openai", "anthropic", "gemini"] as const) {
      const adapter = createAdapter({
        protocol,
        baseUrl: "https://example.test",
        apiKey: "key",
      });
      expect(adapter.protocol).toBe(protocol);
    }
  });
});
