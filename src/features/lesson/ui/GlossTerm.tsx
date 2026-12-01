import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent,
  type PointerEvent,
} from "react";
import type { SourceRef } from "../model/schema";
import { Popover } from "../../../shared/ui/Popover";
import { CitationBadge } from "./CitationBadge";

type Props = {
  term: string;
  definition: string;
  source: SourceRef;
};

/**
 * A glossary word. The definition is carried on the span itself, so the lesson
 * reads the same offline, in export, and with no pointer at all; the popover
 * is an enhancement, not the storage.
 *
 * Hover and focus both open it. Leaving the word starts a short close timer
 * that entering the panel cancels, so moving the pointer across the gap to the
 * citation does not make the panel disappear underneath it.
 */
export function GlossTerm({ term, definition, source }: Props) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const panel = useRef<HTMLDivElement | null>(null);
  const closeTimer = useRef<number | null>(null);
  const panelId = useId();

  const cancelClose = useCallback(() => {
    if (closeTimer.current !== null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  }, []);

  useEffect(
    () => () => {
      cancelClose();
    },
    [cancelClose],
  );

  const openNow = () => {
    cancelClose();
    setOpen(true);
  };

  const closeSoon = () => {
    cancelClose();
    closeTimer.current = window.setTimeout(() => {
      closeTimer.current = null;
      setOpen(false);
    }, 140);
  };

  const onBlur = (event: FocusEvent<HTMLButtonElement>) => {
    const next = event.relatedTarget;
    if (next instanceof Node && panel.current?.contains(next)) return;
    cancelClose();
    setOpen(false);
  };

  const onPanelLeave = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "touch") return;
    closeSoon();
  };

  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onPointerEnter={(event) => {
          if (event.pointerType !== "touch") openNow();
        }}
        onPointerLeave={(event) => {
          if (event.pointerType !== "touch") closeSoon();
        }}
        onFocus={openNow}
        onBlur={onBlur}
        onClick={openNow}
        className="inline cursor-help appearance-none rounded-[1px] border-0 bg-transparent p-0 font-[inherit] text-[inherit] leading-[inherit] text-content underline decoration-content/30 decoration-dotted underline-offset-[3px] transition-colors hover:decoration-content/55 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-content/50"
      >
        {term}
      </button>

      {open ? (
        <Popover
          ref={panel}
          id={panelId}
          anchor={trigger}
          side="top"
          align="start"
          gap={6}
          width={304}
          className="p-3"
          onPointerEnter={cancelClose}
          onPointerLeave={onPanelLeave}
          onDismiss={(reason) => {
            setOpen(false);
            if (reason === "escape") trigger.current?.focus();
          }}
        >
          <p className="text-[12.5px] leading-[1.65] text-content/75">
            {definition}
          </p>
          <div className="mt-2.5 flex justify-end border-t border-stroke/70 pt-2">
            <CitationBadge source={source} />
          </div>
        </Popover>
      ) : null}
    </>
  );
}
