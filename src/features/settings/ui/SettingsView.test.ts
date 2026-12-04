// @vitest-environment happy-dom
import { act, createElement, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { beforeAll, describe, expect, it } from "vitest";
import { installFakeIndexedDb } from "../../../testing/fakeIdb";
import { SettingsView } from "./SettingsView";
import {
  SETTINGS_SECTIONS,
  type SettingsSectionId,
} from "./sections";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;

beforeAll(() => {
  installFakeIndexedDb();
});

async function render(element: ReactElement) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(element);
    await Promise.resolve();
  });
  return {
    container,
    async close() {
      await act(async () => root.unmount());
      container.remove();
    },
  };
}

describe("SettingsView", () => {
  for (const section of SETTINGS_SECTIONS) {
    it(`renders the ${section.id} page`, async () => {
      const view = await render(
        createElement(SettingsView, { section: section.id }),
      );
      expect(view.container.textContent).toContain(section.label);
      await view.close();
    });
  }

  it("keeps the sections a rail can select", () => {
    const ids = SETTINGS_SECTIONS.map((section) => section.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain<SettingsSectionId>("appearance");
  });
});
