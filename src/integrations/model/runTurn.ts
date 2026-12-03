import { createAdapter } from "./adapter";
import { resolveModelId } from "./catalog";
import { getModelKey } from "./keys";
import { runAgentTurn } from "./loop";
import { TOOL_SPECS } from "./tools";

/**
 * The one way quireth talks to a model.
 *
 * Below this file: the catalog's protocol, base URL and model, the keychain,
 * and the three adapters. Above it: a composed system and user message and a
 * callback for each streamed piece. Nothing above knows which provider or
 * wire format answered.
 *
 * Tools are offered only when there is a course to read. A grade or a chat
 * with no course open answers from the prompt alone, and offering it tools it
 * cannot use would spend a model turn discovering that.
 */

export type TurnHandle = {
  cancel(): Promise<void>;
  /** Resolves after `onDone` or `onError`, whichever the turn reaches. */
  done: Promise<void>;
};

export type TurnInput = {
  /** Compiled by the agent feature; already contains persona and contracts. */
  system: string;
  user: string;
  /** `provider/model`, the id the model picker stores. */
  model: string;
  /** The course the tools may read. Omitted for a turn with no course. */
  courseId?: string;
  onDelta: (text: string) => void;
  onDone: (full: string) => void;
  onError: (message: string) => void;
};

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export async function runTurn(input: TurnInput): Promise<TurnHandle> {
  const resolved = resolveModelId(input.model);
  if (!resolved) {
    throw new Error(
      `Unknown model "${input.model}". Choose a provider and model in settings.`,
    );
  }

  const key = await getModelKey(resolved.provider.id);
  if (!key) {
    throw new Error(
      `No ${resolved.provider.name} API key is stored. Add one in settings.`,
    );
  }

  const adapter = createAdapter({
    protocol: resolved.provider.protocol,
    baseUrl: resolved.provider.baseUrl,
    apiKey: key,
  });

  const controller = new AbortController();
  let cancelled = false;

  const done = (async () => {
    try {
      const result = await runAgentTurn({
        adapter,
        model: resolved.modelId,
        system: input.system,
        user: input.user,
        courseId: input.courseId ?? "",
        tools: input.courseId ? TOOL_SPECS : [],
        signal: controller.signal,
        onDelta: input.onDelta,
      });
      if (!cancelled) input.onDone(result.text);
    } catch (error) {
      if (!cancelled) input.onError(messageOf(error));
    }
  })();

  return {
    done,
    async cancel() {
      cancelled = true;
      controller.abort();
      await done;
    },
  };
}
