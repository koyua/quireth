import { describe, expect, it } from "vitest";
import {
  SETTINGS_GROUPS,
  SETTINGS_SECTIONS,
  settingsSection,
} from "./sections";

describe("settings sections", () => {
  it("lists each section once across every group", () => {
    const ids = SETTINGS_SECTIONS.map((section) => section.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(settingsSection(id).label.length).toBeGreaterThan(0);
    }
  });

  it("keeps every group non-empty and labelled", () => {
    for (const group of SETTINGS_GROUPS) {
      expect(group.label.length).toBeGreaterThan(0);
      expect(group.sections.length).toBeGreaterThan(0);
    }
  });
});
