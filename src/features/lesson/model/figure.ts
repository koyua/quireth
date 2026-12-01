import { z } from "zod";
import type { FigureKind, FigureSpec } from "../ui/figures/model/types";

/**
 * The figure vocabulary is whatever the renderer can actually draw, and the
 * renderer is `ui/figures`. This schema mirrors those data contracts so a
 * generated lesson carries payloads the primitives already know how to draw.
 *
 * Kept in step with `ui/figures/model/types.ts` by hand: the model prompt is
 * generated from this schema, so a kind missing here can never be emitted, and
 * a payload that drifts here shows up as an "unsupported" note at render time.
 */
export const FIGURE_KINDS = [
  "bar",
  "line",
  "waterfall",
  "stacked-bar",
  "pie",
  "scatter",
  "timeline",
  "tree",
  "flow",
  "matrix",
  "balance-sheet",
  "ledger",
  "gantt",
  "quadrant",
] as const satisfies readonly FigureKind[];

const Name = z.string().min(1);

/** Every figure names itself and says what its numbers are. */
const meta = {
  title: Name,
  unit: z.string().min(1).optional(),
};

const LinePoint = z.object({ label: Name, value: z.number() });
const StatementLine = z.object({ label: Name, value: z.number() });

const Data = {
  bar: z.object({
    ...meta,
    groups: z
      .array(z.object({ label: Name, values: z.array(z.number()).min(1) }))
      .min(1),
    series: z.array(Name).optional(),
  }),
  line: z.object({
    ...meta,
    series: z
      .array(z.object({ name: Name.optional(), points: z.array(LinePoint).min(1) }))
      .min(1),
  }),
  waterfall: z.object({
    ...meta,
    startLabel: Name,
    start: z.number(),
    steps: z
      .array(z.object({ label: Name, delta: z.number() }))
      .min(1),
    endLabel: Name.optional(),
  }),
  "stacked-bar": z.object({
    ...meta,
    series: z.array(Name).min(1),
    bars: z
      .array(z.object({ label: Name, values: z.array(z.number()).min(1) }))
      .min(1),
  }),
  pie: z.object({
    ...meta,
    slices: z.array(z.object({ label: Name, value: z.number().min(0) })).min(1),
  }),
  scatter: z.object({
    ...meta,
    points: z
      .array(z.object({ x: z.number(), y: z.number(), label: Name.optional() }))
      .min(1),
    xLabel: Name.optional(),
    yLabel: Name.optional(),
    trend: z.boolean().optional(),
  }),
  timeline: z.object({
    ...meta,
    events: z.array(z.object({ date: Name, label: Name })).min(1),
  }),
  tree: z.object({
    ...meta,
    root: z.lazy(() =>
      z.object({ label: Name, children: z.array(TreeNode).optional() }),
    ),
  }),
  flow: z.object({
    ...meta,
    nodes: z.array(z.object({ id: Name, label: Name })).min(1),
    edges: z.array(
      z.object({ from: Name, to: Name, label: Name.optional() }),
    ),
  }),
  matrix: z.object({
    ...meta,
    rows: z.array(Name).min(1),
    columns: z.array(Name).min(1),
    items: z.array(
      z.object({ label: Name, row: z.number().int().min(0), column: z.number().int().min(0) }),
    ),
    quadrantLabels: z.array(Name).optional(),
  }),
  "balance-sheet": z.object({
    ...meta,
    assets: z.array(StatementLine).min(1),
    liabilities: z.array(StatementLine).min(1),
    equity: z.array(StatementLine).optional(),
  }),
  ledger: z.object({
    ...meta,
    debits: z.array(z.object({ label: Name, amount: z.number() })).min(1),
    credits: z.array(z.object({ label: Name, amount: z.number() })).min(1),
  }),
  gantt: z.object({
    ...meta,
    tasks: z.array(z.object({ label: Name, start: Name, end: Name })).min(1),
    today: Name,
    start: Name.optional(),
    end: Name.optional(),
  }),
  quadrant: z.object({
    ...meta,
    items: z.array(z.object({ label: Name, x: z.number(), y: z.number() })),
    quadrants: z.tuple([Name, Name, Name, Name]),
    xLabel: Name.optional(),
    yLabel: Name.optional(),
  }),
} as const;

const TreeNode: z.ZodType<{ label: string; children?: unknown[] }> = z.object({
  label: Name,
  children: z.array(z.lazy(() => TreeNode)).optional(),
});

const options = FIGURE_KINDS.map((kind) =>
  z.object({
    kind: z.literal(kind),
    data: Data[kind],
    /** Overrides `data.title` as the accessible name. */
    ariaLabel: Name.optional(),
    className: z.string().optional(),
  }),
);

export const FigureSchema = z.union(
  options as unknown as [z.ZodTypeAny, ...z.ZodTypeAny[]],
);

export type { FigureSpec };
