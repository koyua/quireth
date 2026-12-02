import { applyHarnessEvent } from "../core/apply";
import { startHarnessBridge } from "../core/child";
import { cancelPiTurn, sendPiTurn, stopPiSession } from "../providers/pi/pi";
import {
  newSession,
  type Session,
} from "../../../features/sessions/model/session";
import type { HarnessEvent } from "../core/types";

/**
 * The one way quireth talks to a model.
 *
 * Everything below this file — the provider, the child process, the event
 * protocol — is MonoCode's harness, kept because it already speaks pi's wire
 * format. Nothing above it needs to know that: callers hand over a composed
 * system and user message and receive text deltas.
 *
 * pi has no separate system channel on the CLI, so the system prompt is sent as
 * a preamble block. That is deliberate: a second, model-specific message shape
 * would be one more thing that drifts when pi ships a release.
 */

export type TurnHandle = {
  sessionId: string;
  cancel(): Promise<void>;
};

export type TurnInput = {
  /** Compiled by the agent feature; already contains persona and contracts. */
  system: string;
  user: string;
  /** Model id from the catalog, e.g. `sonnet-4`. */
  model: string;
  /** Course root; pi uses it as its working directory. */
  cwd: string;
  onDelta: (text: string) => void;
  onDone: (full: string) => void;
  onError: (message: string) => void;
};

/** The assistant text so far, so a delta can be computed from the whole. */
function assistantText(session: Session): string {
  for (let index = session.blocks.length - 1; index >= 0; index -= 1) {
    const block = session.blocks[index];
    if (block.role === "assistant") return block.text;
  }
  return "";
}

let bridge: (() => void) | null = null;

/** Ref-counted by the harness itself; held for the life of the app. */
function ensureBridge(): void {
  bridge ??= startHarnessBridge();
}

export async function runTurn(input: TurnInput): Promise<TurnHandle> {
  ensureBridge();

  let session = newSession("pi", input.cwd, input.model, "supervised");
  const sessionId = session.id;
  let emitted = "";
  let finished = false;

  const handleEvent = (event: HarnessEvent) => {
    session = applyHarnessEvent(session, event);

    if (event.type === "message.delta") {
      const whole = assistantText(session);
      if (whole.length > emitted.length) {
        input.onDelta(whole.slice(emitted.length));
        emitted = whole;
      }
      return;
    }

    if (event.type === "session.error") {
      finished = true;
      input.onError(event.message);
      return;
    }

    if (event.type === "session.ended" && !finished) {
      finished = true;
      input.onDone(assistantText(session) || emitted);
    }
  };

  await sendPiTurn({
    sessionId,
    cwd: input.cwd,
    model: input.model,
    runtimeMode: "supervised",
    onEvent: handleEvent,
    text: `${input.system}\n\n---\n\n${input.user}`,
  });

  return {
    sessionId,
    async cancel() {
      finished = true;
      await cancelPiTurn(sessionId);
      await stopPiSession(sessionId).catch(() => undefined);
    },
  };
}

/**
 * Release the harness child processes. Called when the window unloads; the
 * bridge otherwise keeps a pi process alive for the next turn.
 */
export function stopTurns(): void {
  bridge?.();
  bridge = null;
}
