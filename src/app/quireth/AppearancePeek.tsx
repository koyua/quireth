import { useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import {
  NEW_THREAD_BACKGROUND_EFFECTS,
  NEW_THREAD_BACKGROUND_EFFECT_LABELS,
  applyChatBackground,
  applyThemeTint,
  loadChatBackgroundPath,
  loadNewThreadBackgroundEffect,
  loadThemeHue,
  loadThemeSaturation,
  saveChatBackgroundPath,
  saveThemeHue,
  saveThemeSaturation,
  setNewThreadBackgroundEffect,
} from "../../features/settings/model/appearance";

/**
 * A temporary surface, not a settings screen. It exists so the inherited
 * appearance engine can be exercised end to end — background image, the six
 * effects, and the hue/saturation theme tint — before any of quireth's own
 * screens are built on top of it.
 */
export function AppearancePeek({ onClose }: { onClose: () => void }) {
  const [hue, setHue] = useState(loadThemeHue);
  const [saturation, setSaturation] = useState(loadThemeSaturation);
  const [effect, setEffect] = useState(loadNewThreadBackgroundEffect);
  const [path, setPath] = useState<string | null>(loadChatBackgroundPath);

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
      // Dialog unavailable outside the Tauri shell; nothing to recover.
    }
  }

  function changeTint(nextHue: number, nextSaturation: number) {
    setHue(nextHue);
    setSaturation(nextSaturation);
    saveThemeHue(nextHue);
    saveThemeSaturation(nextSaturation);
    applyThemeTint(nextHue, nextSaturation);
  }

  return (
    <div className="absolute inset-0 z-50 grid place-items-center bg-black/40 p-6">
      <div className="w-[360px] rounded-xl border border-stroke/70 bg-background-base p-4 shadow-2xl">
        <div className="flex items-center justify-between pb-3">
          <h2 className="text-[13px] font-medium">Appearance</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-[11.5px] text-content/45 hover:text-content/80"
          >
            Close
          </button>
        </div>

        <button
          type="button"
          onClick={() => void pickImage()}
          className="w-full rounded-lg border border-stroke/70 px-3 py-2 text-left text-[12px] text-content/75 hover:bg-content/6"
        >
          {path ? "Change background image…" : "Choose background image…"}
        </button>

        <div className="mt-4">
          <div className="pb-1.5 text-[10.5px] tracking-[0.1em] text-content/35 uppercase">
            Effect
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
                className={`rounded-md border px-2 py-1.5 text-[11.5px] transition-colors ${
                  effect === id
                    ? "border-content/30 bg-content/10 text-content"
                    : "border-stroke/60 text-content/55 hover:bg-content/6"
                }`}
              >
                {NEW_THREAD_BACKGROUND_EFFECT_LABELS[id]}
              </button>
            ))}
          </div>
        </div>

        <label className="mt-4 block">
          <span className="text-[10.5px] tracking-[0.1em] text-content/35 uppercase">
            Hue {hue}
          </span>
          <input
            type="range"
            min={0}
            max={360}
            value={hue}
            onChange={(e) => changeTint(Number(e.target.value), saturation)}
            className="mt-1 w-full accent-current"
          />
        </label>

        <label className="mt-2 block">
          <span className="text-[10.5px] tracking-[0.1em] text-content/35 uppercase">
            Saturation {saturation}%
          </span>
          <input
            type="range"
            min={0}
            max={100}
            value={saturation}
            onChange={(e) => changeTint(hue, Number(e.target.value))}
            className="mt-1 w-full accent-current"
          />
        </label>

        <p className="pt-3 text-[10.5px] leading-relaxed text-content/30">
          Temporary surface — proves the inherited engine still works end to end.
        </p>
      </div>
    </div>
  );
}
