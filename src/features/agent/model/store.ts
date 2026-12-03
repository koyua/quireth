import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type {
  Agent,
  Pedagogy,
  PedagogyLanguage,
  PedagogyStrictness,
  PedagogyStyle,
} from "./types";

/**
 * The single agent record lives in IndexedDB because it is the install's
 * identity: renaming the tutor must survive a cleared cache, a reload and a
 * new window. Pedagogy is a preference, so it sits in localStorage beside the
 * appearance settings and changes take effect at once.
 *
 * There is exactly one agent. The module has no create function, no id
 * parameter and no listing function: every read addresses the one fixed key
 * below, so calling `loadAgent` any number of times - from any window, before
 * or after a first run - converges on the same row. A second agent cannot be
 * created through this API, by construction.
 */

const DB_NAME = "quireth.agent";
const DB_VERSION = 1;
const AGENT_KEY = "quireth-agent";
const PEDAGOGY_KEY = "quireth.agent.pedagogy";

export const DEFAULT_AGENT_NAME = "Prof. Quireth";

export const PEDAGOGY_DEFAULT: Pedagogy = {
  style: "socratic",
  strictness: "strict",
  language: "en",
  examTarget: "CA Intermediate",
};

interface AgentSchema extends DBSchema {
  agent: { key: string; value: Agent };
}

let handle: Promise<IDBPDatabase<AgentSchema>> | null = null;
let cachedAgent: Agent | null = null;
/** Holds a merged pedagogy only while storage refused to keep it. */
let unsavedPedagogy: Pedagogy | null = null;

/**
 * One connection for the app. A failed open is not cached, so a transient
 * IndexedDB failure can be retried instead of poisoning the session.
 */
function db(): Promise<IDBPDatabase<AgentSchema>> {
  handle ??= openDB<AgentSchema>(DB_NAME, DB_VERSION, {
    upgrade(database) {
      database.createObjectStore("agent", { keyPath: "id" });
    },
  }).catch((error: unknown) => {
    handle = null;
    throw error;
  });
  return handle;
}

async function readOrCreate(): Promise<Agent> {
  const database = await db();
  const stored = await database.get("agent", AGENT_KEY);
  if (stored) return stored;
  const created: Agent = {
    id: AGENT_KEY,
    name: DEFAULT_AGENT_NAME,
    createdAt: Date.now(),
  };
  try {
    await database.add("agent", created);
    return created;
  } catch {
    // Two first runs raced between the read and the add. The fixed key means
    // the other call wrote the only record there can be; read it back.
    const winner = await database.get("agent", AGENT_KEY);
    if (!winner) throw new Error("The agent record could not be created.");
    return winner;
  }
}

/** The one agent, created with a default name on the very first run. */
export async function loadAgent(): Promise<Agent> {
  cachedAgent ??= await readOrCreate();
  return { ...cachedAgent };
}

/** Rename the one agent. There is no path here that creates another. */
export async function renameAgent(name: string): Promise<Agent> {
  const trimmed = name.trim();
  if (trimmed.length === 0) {
    throw new Error("An agent needs a name.");
  }
  const current = await loadAgent();
  const renamed: Agent = { ...current, name: trimmed };
  await (await db()).put("agent", renamed);
  cachedAgent = renamed;
  return { ...renamed };
}

/** The learner's teaching preferences, with defaults standing in for gaps. */
export function loadPedagogy(): Pedagogy {
  if (unsavedPedagogy) return { ...unsavedPedagogy };
  const raw = readStoredPedagogy();
  if (raw === null) return { ...PEDAGOGY_DEFAULT };
  try {
    return normalizePedagogy(JSON.parse(raw), PEDAGOGY_DEFAULT);
  } catch {
    return { ...PEDAGOGY_DEFAULT };
  }
}

/**
 * Merge a partial choice into the stored pedagogy. A patch changes only the
 * fields it names and only to valid values; everything else is kept. If
 * storage refuses the write, the merged value still holds for this window.
 */
export function savePedagogy(patch: Partial<Pedagogy>): Pedagogy {
  const current = loadPedagogy();
  const next = normalizePedagogy({ ...current, ...patch }, current);
  if (writeStoredPedagogy(next)) {
    unsavedPedagogy = null;
  } else {
    unsavedPedagogy = next;
  }
  return { ...next };
}

function readStoredPedagogy(): string | null {
  try {
    return typeof localStorage === "undefined"
      ? null
      : localStorage.getItem(PEDAGOGY_KEY);
  } catch {
    return null;
  }
}

function writeStoredPedagogy(value: Pedagogy): boolean {
  try {
    if (typeof localStorage === "undefined") return false;
    localStorage.setItem(PEDAGOGY_KEY, JSON.stringify(value));
    return true;
  } catch {
    // private mode / quota: keep the session value instead
    return false;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStyle(value: unknown): value is PedagogyStyle {
  return (
    value === "socratic" || value === "direct" || value === "worked-example"
  );
}

function isStrictness(value: unknown): value is PedagogyStrictness {
  return value === "strict" || value === "balanced" || value === "lenient";
}

function isLanguage(value: unknown): value is PedagogyLanguage {
  return value === "en" || value === "hi" || value === "hinglish";
}

/**
 * Field-by-field validation: a corrupt or partial stored object degrades to
 * the fallback one field at a time rather than resetting the learner's whole
 * choice.
 */
function normalizePedagogy(value: unknown, fallback: Pedagogy): Pedagogy {
  const record = isRecord(value) ? value : {};
  return {
    style: isStyle(record.style) ? record.style : fallback.style,
    strictness: isStrictness(record.strictness)
      ? record.strictness
      : fallback.strictness,
    language: isLanguage(record.language) ? record.language : fallback.language,
    examTarget:
      typeof record.examTarget === "string" && record.examTarget.trim().length > 0
        ? record.examTarget.trim()
        : fallback.examTarget,
  };
}
