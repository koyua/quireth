import { useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import {
  NEW_THREAD_BACKGROUND_EFFECTS,
  NEW_THREAD_BACKGROUND_EFFECT_LABELS,
  SIDEBAR_BLUR_DEFAULT,
  SIDEBAR_BLUR_MAX,
  SIDEBAR_BLUR_MIN,
  SIDEBAR_OPACITY_DEFAULT,
  SIDEBAR_OPACITY_MAX,
  SIDEBAR_OPACITY_MIN,
  THEME_DARK_LIGHTNESS_MAX,
  THEME_DARK_LIGHTNESS_MIN,
  THEME_HUE_DEFAULT,
  THEME_HUE_MAX,
  THEME_HUE_MIN,
  THEME_SATURATION_DEFAULT,
  THEME_SATURATION_MAX,
  THEME_SATURATION_MIN,
  applyAccentColor,
  applyBodyGlass,
  applyChatBackground,
  applyInsetLayout,
  applySidebarBlur,
  applySidebarOpacity,
  applyThemeDarkLightness,
  applyThemeTint,
  applyWorkspaceTheme,
  loadAccentColor,
  loadBodyGlass,
  loadChatBackgroundPath,
  loadInsetLayout,
  loadNewThreadBackgroundEffect,
  loadSidebarBlur,
  loadSidebarOpacity,
  loadThemeDarkLightness,
  loadThemeHue,
  loadThemeSaturation,
  loadWorkspaceTheme,
  saveAccentColor,
  saveBodyGlass,
  saveChatBackgroundPath,
  saveInsetLayout,
  saveSidebarBlur,
  saveSidebarOpacity,
  saveThemeDarkLightness,
  saveThemeHue,
  saveThemeSaturation,
  saveWorkspaceTheme,
  setNewThreadBackgroundEffect,
  type NewThreadBackgroundEffect,
} from "../model/appearance";
import { WORKSPACE_THEMES, type WorkspaceThemeId } from "../model/workspaceThemes";
import { Field, Group } from "./controls";

/**
 * The inherited appearance engine, given a page instead of a temporary modal.
 * Every control writes its key and applies the same frame, so the window and
 * the saved preference cannot disagree.
 */
export function AppearanceSettings() {
  const [theme, setTheme] = useState<WorkspaceThemeId>(loadWorkspaceTheme);
  const [accent, setAccent] = useState<string | null>(loadAccentColor);
  const [hue, setHue] = useState(loadThemeHue);
  const [saturation, setSaturation] = useState(loadThemeSaturation);
  const [darkness, setDarkness] = useState(loadThemeDarkLightness);
  const [opacity, setOpacity] = useState(loadSidebarOpacity);
  const [blur, setBlur] = useState(loadSidebarBlur);
  const [bodyGlass, setBodyGlassState] = useState(loadBodyGlass);
  const [inset, setInset] = useState(loadInsetLayout);
  const [path, setPath] = useState<string | null>(loadChatBackgroundPath);
  const [effect, setEffect] = useState<NewThreadBackgroundEffect>(
    loadNewThreadBackgroundEffect,
  );

  function tint(next: { hue?: number; saturation?: number }) {
    const h = next.hue ?? hue;
    const s = next.saturation ?? saturation;
    setHue(h);
    setSaturation(s);
    saveThemeHue(h);
    saveThemeSaturation(s);
    applyThemeTint(h, s);
  }

  async function pickImage() {
    try {
      const picked = await open({
        multiple: false,
        filters: [{ name: "Image", extensions: ["png", "jpg", "jpeg", "webp"] }],
      });
      if (typeof picked !== "string") return;
      setPath(picked);
      saveChatBackgroundPath(picked);
      applyChatBackground(picked);
      setNewThreadBackgroundEffect(effect);
    } catch {
      // Dialog unavailable outside the Tauri shell.
    }
  }

  return (
    <div className="space-y-7">
      <Group title="Palette" note="A workspace palette repaints the shell, cards and text.">
        <Field label="Theme">
          <select
            value={theme}
            onChange={(event) => {
              const next = event.target.value as WorkspaceThemeId;
              setTheme(next);
              saveWorkspaceTheme(next);
              applyWorkspaceTheme(next);
            }}
            className="rounded-md border border-stroke/80 bg-transparent px-2 py-1.5 text-[12px] text-content/75 focus:border-content/25 focus:outline-none"
          >
            {WORKSPACE_THEMES.map((entry) => (
              <option
                key={entry.id}
                value={entry.id}
                className="bg-background-base text-content"
              >
                {entry.label}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Accent" hint="Used by links, selection and focus rings.">
          <span className="flex items-center gap-2">
            <input
              type="color"
              value={accent ?? "#4da3f5"}
              onChange={(event) => {
                const next = event.target.value;
                setAccent(next);
                saveAccentColor(next);
                applyAccentColor(next);
              }}
              aria-label="Accent colour"
              className="size-7 cursor-pointer rounded border border-stroke/70 bg-transparent p-0"
            />
            <button
              type="button"
              onClick={() => {
                setAccent(null);
                saveAccentColor(null);
                applyAccentColor(null);
              }}
              className="text-[10.5px] text-content/35 underline underline-offset-2 hover:text-content/65"
            >
              Default
            </button>
          </span>
        </Field>
      </Group>

      <Group title="Tint" note="The neutral shell is built from one hue and one saturation.">
        <Slider
          label={`Hue ${hue}°`}
          value={hue}
          min={THEME_HUE_MIN}
          max={THEME_HUE_MAX}
          onChange={(value) => tint({ hue: value })}
        />
        <Slider
          label={`Saturation ${saturation}%`}
          value={saturation}
          min={THEME_SATURATION_MIN}
          max={THEME_SATURATION_MAX}
          onChange={(value) => tint({ saturation: value })}
        />
        <Slider
          label={`Dark lightness ${darkness}%`}
          value={darkness}
          min={THEME_DARK_LIGHTNESS_MIN}
          max={THEME_DARK_LIGHTNESS_MAX}
          onChange={(value) => {
            setDarkness(value);
            saveThemeDarkLightness(value);
            applyThemeDarkLightness(value);
          }}
        />
      </Group>

      <Group title="Glass" note="Drawn by the native window where the desktop supports it.">
        <Toggle
          label="Body glass"
          checked={bodyGlass}
          onChange={(next) => {
            setBodyGlassState(next);
            saveBodyGlass(next);
            applyBodyGlass(next);
          }}
        />
        <Toggle
          label="Inset layout"
          checked={inset}
          onChange={(next) => {
            setInset(next);
            saveInsetLayout(next);
            applyInsetLayout(next);
          }}
        />
        <Slider
          label={`Sidebar opacity ${Math.round(opacity * 100)}%`}
          value={opacity}
          min={SIDEBAR_OPACITY_MIN}
          max={SIDEBAR_OPACITY_MAX}
          step={0.01}
          onChange={(value) => {
            setOpacity(value);
            saveSidebarOpacity(value);
            applySidebarOpacity(value);
          }}
        />
        <Slider
          label={`Sidebar blur ${blur}px`}
          value={blur}
          min={SIDEBAR_BLUR_MIN}
          max={SIDEBAR_BLUR_MAX}
          onChange={(value) => {
            setBlur(value);
            saveSidebarBlur(value);
            applySidebarBlur(value);
          }}
        />
        {!bodyGlass ? (
          <button
            type="button"
            onClick={() => {
              setOpacity(SIDEBAR_OPACITY_DEFAULT);
              setBlur(SIDEBAR_BLUR_DEFAULT);
              saveSidebarOpacity(SIDEBAR_OPACITY_DEFAULT);
              applySidebarOpacity(SIDEBAR_OPACITY_DEFAULT);
              saveSidebarBlur(SIDEBAR_BLUR_DEFAULT);
              applySidebarBlur(SIDEBAR_BLUR_DEFAULT);
            }}
            className="text-[10.5px] text-content/30 underline underline-offset-2 hover:text-content/60"
          >
            Reset glass values
          </button>
        ) : null}
      </Group>

      <Group title="Background" note="An image behind the shell, with an optional treatment.">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void pickImage()}
            className="rounded-md border border-stroke/70 px-2.5 py-1.5 text-[11px] text-content/70 transition-colors hover:bg-content/6 hover:text-content"
          >
            {path ? "Change image…" : "Choose image…"}
          </button>
          {path ? (
            <button
              type="button"
              onClick={() => {
                setPath(null);
                saveChatBackgroundPath(null);
                applyChatBackground(null);
              }}
              className="text-[10.5px] text-content/35 underline underline-offset-2 hover:text-content/65"
            >
              Remove
            </button>
          ) : null}
          <span className="min-w-0 flex-1 truncate text-[10px] text-content/25">
            {path ?? "No image"}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {NEW_THREAD_BACKGROUND_EFFECTS.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setEffect(id);
                setNewThreadBackgroundEffect(id);
              }}
              className={`rounded-md border px-2 py-1.5 text-[11px] transition-colors ${
                effect === id
                  ? "border-content/30 bg-content/10 text-content"
                  : "border-stroke/60 text-content/55 hover:bg-content/6"
              }`}
            >
              {NEW_THREAD_BACKGROUND_EFFECT_LABELS[id]}
            </button>
          ))}
        </div>
        <p className="text-[10px] leading-relaxed text-content/30">
          The default tint values are {THEME_HUE_DEFAULT}° and{" "}
          {THEME_SATURATION_DEFAULT}%.
        </p>
      </Group>
    </div>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block">
      <span className="block text-[10.5px] text-content/45">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="mt-1 w-full accent-current"
      />
    </label>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-4">
      <span className="text-[11.5px] text-content/70">{label}</span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="accent-current"
      />
    </label>
  );
}
