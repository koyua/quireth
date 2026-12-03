import { FIGURE_KINDS, type FigureKind, type FigureSpec } from "./types";

const KINDS = new Set<string>(FIGURE_KINDS);

export function isFigureKind(value: unknown): value is FigureKind {
  return typeof value === "string" && KINDS.has(value);
}

/** The kind string on any malformed spec, for the unsupported-kind note. */
export function readKind(value: unknown): string | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const kind = (value as { kind?: unknown }).kind;
  return typeof kind === "string" ? kind : undefined;
}

/** The arrays a dispatcher would dereference; a spec missing one is refused. */
const REQUIRED_ARRAYS: Record<FigureKind, readonly string[]> = {
  bar: ["groups"],
  line: ["series"],
  waterfall: ["steps"],
  "stacked-bar": ["series", "bars"],
  pie: ["slices"],
  scatter: ["points"],
  timeline: ["events"],
  tree: [],
  flow: ["nodes", "edges"],
  matrix: ["rows", "columns", "items"],
  "balance-sheet": ["assets", "liabilities"],
  ledger: ["debits", "credits"],
  gantt: ["tasks"],
  quadrant: ["items", "quadrants"],
};

/**
 * Narrow guard at the boundary between stored lesson data and the primitives.
 * It proves the discriminant and the containers each renderer walks, not field
 * types: a stray string inside a label is harmless, a missing array is not.
 */
export function isFigureSpec(value: unknown): value is FigureSpec {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  if (!isFigureKind(record.kind)) return false;
  const data = record.data;
  if (typeof data !== "object" || data === null) return false;
  const payload = data as Record<string, unknown>;
  if (!REQUIRED_ARRAYS[record.kind].every((key) => Array.isArray(payload[key]))) {
    return false;
  }
  if (record.kind === "tree") {
    if (typeof payload.root !== "object" || payload.root === null) return false;
  }
  if (record.kind === "quadrant") {
    const quadrants = payload.quadrants;
    if (!Array.isArray(quadrants) || quadrants.length !== 4) return false;
  }
  if (record.kind === "gantt" && typeof payload.today !== "string") return false;
  return true;
}
