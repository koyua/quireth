import { useState } from "react";
import {
  applyThemePreference,
  loadThemePreference,
  saveThemePreference,
  type ThemePreference,
} from "../model/appearance";
import {
  applyUiScale,
  loadUiScale,
  saveUiScale,
  UI_SCALE_PERCENTS,
} from "../model/uiScale";
import { Field, Group, Segmented } from "./controls";

/**
 * The handful of choices that belong to the app rather than to a course:
 * whether the shell follows the system theme, and how large it paints.
 */
export function GeneralSettings() {
  const [scheme, setScheme] = useState<ThemePreference>(loadThemePreference);
  const [scale, setScale] = useState(loadUiScale);

  function chooseScheme(next: ThemePreference) {
    setScheme(next);
    saveThemePreference(next);
    applyThemePreference(next);
  }

  function chooseScale(next: number) {
    setScale(next);
    saveUiScale(next);
    void applyUiScale(next);
  }

  return (
    <div className="space-y-7">
      <Group
        title="Theme"
        note="Follow the desktop, or pin the shell to light or dark."
      >
        <Field label="Colour scheme">
          <Segmented
            value={scheme}
            options={[
              ["system", "System"],
              ["light", "Light"],
              ["dark", "Dark"],
            ]}
            onChange={chooseScheme}
          />
        </Field>
      </Group>

      <Group
        title="Interface scale"
        note="Scales the whole webview, so menus and drag geometry stay aligned."
      >
        <Field label="Size">
          <select
            value={scale}
            onChange={(event) => chooseScale(Number(event.target.value))}
            className="rounded-md border border-stroke/80 bg-transparent px-2 py-1.5 text-[12px] text-content/75 focus:border-content/25 focus:outline-none"
          >
            {UI_SCALE_PERCENTS.map((percent) => (
              <option
                key={percent}
                value={percent / 100}
                className="bg-background-base text-content"
              >
                {percent}%
              </option>
            ))}
          </select>
        </Field>
        <p className="text-[10.5px] leading-relaxed text-content/30">
          A saved scale is reapplied before the first paint on the next launch.
        </p>
      </Group>
    </div>
  );
}
