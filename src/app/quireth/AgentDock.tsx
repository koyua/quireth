import { SlidersHorizontal } from "../../shared/ui/icons";

/**
 * One agent, always the same one. This dock is its home: identity above,
 * appearance behind the sliders, the model behind the identity itself. There is
 * no agent switcher, by design.
 */
export function AgentDock({
  onOpenAppearance,
  onOpenModel,
  connected,
}: {
  onOpenAppearance: () => void;
  onOpenModel: () => void;
  connected: boolean;
}) {
  return (
    <div className="mt-auto border-t border-stroke/50 px-2 py-2">
      <div className="flex items-center gap-2.5 rounded-lg px-2 py-1.5">
        <div
          aria-hidden="true"
          className="grid size-7 shrink-0 place-items-center rounded-full bg-content/10 text-[11px] font-medium text-content/70"
        >
          Q
        </div>
        <button
          type="button"
          onClick={onOpenModel}
          className="min-w-0 flex-1 rounded-md text-left transition-colors hover:text-content/90"
        >
          <div className="truncate text-[12.5px] text-content/85">quireth</div>
          <div className="truncate text-[10.5px] text-content/35">
            {connected ? "model connected" : "no model connected — set up"}
          </div>
        </button>
        <button
          type="button"
          aria-label="Appearance"
          onClick={onOpenAppearance}
          className="grid size-6 place-items-center rounded-md text-content/40 transition-colors hover:bg-content/8 hover:text-content/90"
        >
          <SlidersHorizontal className="size-3.5" />
        </button>
      </div>
    </div>
  );
}
