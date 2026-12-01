/**
 * Data contracts for the lesson figures.
 *
 * A figure draws exactly the numbers it is handed: no sample series, no
 * inferred values. Totals a textbook would print (a waterfall's end bar, a
 * balance sheet's total) are computed from the rows the caller supplies.
 */

export type FigureMeta = {
  /** Used as the accessible name when the caller gives no `ariaLabel`. */
  title?: string;
  /** Printed with values, e.g. "₹ crore" or "%". */
  unit?: string;
};

export type FigureProps<Data> = {
  data: Data;
  className?: string;
  ariaLabel?: string;
  /** Owned by FigureBlock. Primitives accept it but never draw it. */
  caption?: string;
};

/* ---------------------------------------------------------------- bars -- */

export type BarGroup = { label: string; values: readonly number[] };

export type BarData = FigureMeta & {
  groups: readonly BarGroup[];
  /** One name per value; two or more names render grouped bars with a legend. */
  series?: readonly string[];
};

export type StackedBar = { label: string; values: readonly number[] };

export type StackedBarData = FigureMeta & {
  /** Segment names, in stacking order from the baseline up. */
  series: readonly string[];
  bars: readonly StackedBar[];
};

/* ---------------------------------------------------------------- line -- */

export type LinePoint = { label: string; value: number };
export type LineSeries = { name?: string; points: readonly LinePoint[] };

export type LineData = FigureMeta & {
  /** The x axis is the union of point labels, in first-seen order. */
  series: readonly LineSeries[];
};

/* ----------------------------------------------------------- waterfall -- */

export type WaterfallStep = { label: string; delta: number };

export type WaterfallData = FigureMeta & {
  startLabel: string;
  start: number;
  steps: readonly WaterfallStep[];
  endLabel?: string;
};

/* -------------------------------------------------------------- circle -- */

export type PieSlice = { label: string; value: number };
export type PieData = FigureMeta & { slices: readonly PieSlice[] };

/* ------------------------------------------------------------- scatter -- */

export type ScatterPoint = { x: number; y: number; label?: string };

export type ScatterData = FigureMeta & {
  points: readonly ScatterPoint[];
  xLabel?: string;
  yLabel?: string;
  /** Draw a least-squares line through the points. */
  trend?: boolean;
};

/* ------------------------------------------------------------ timeline -- */

export type TimelineEvent = { date: string; label: string };
export type TimelineData = FigureMeta & { events: readonly TimelineEvent[] };

/* ---------------------------------------------------------------- tree -- */

export type TreeNode = { label: string; children?: readonly TreeNode[] };
export type TreeData = FigureMeta & { root: TreeNode };

/* ---------------------------------------------------------------- flow -- */

export type FlowNode = { id: string; label: string };
export type FlowEdge = { from: string; to: string; label?: string };
export type FlowData = FigureMeta & {
  nodes: readonly FlowNode[];
  edges: readonly FlowEdge[];
};

/* -------------------------------------------------------------- matrix -- */

export type MatrixItem = { label: string; row: number; column: number };

export type MatrixData = FigureMeta & {
  rows: readonly string[];
  columns: readonly string[];
  items: readonly MatrixItem[];
  /** Row-major quadrant names, one per cell. */
  quadrantLabels?: readonly string[];
};

/* ------------------------------------------------------- balance sheet -- */

export type StatementLine = { label: string; value: number };

export type BalanceSheetData = FigureMeta & {
  assets: readonly StatementLine[];
  liabilities: readonly StatementLine[];
  /** Listed under the liabilities in the right-hand column. */
  equity?: readonly StatementLine[];
};

/* --------------------------------------------------------------- ledger -- */

export type LedgerEntry = { label: string; amount: number };

export type LedgerData = FigureMeta & {
  debits: readonly LedgerEntry[];
  credits: readonly LedgerEntry[];
};

/* ---------------------------------------------------------------- gantt -- */

export type GanttTask = { label: string; start: string; end: string };

export type GanttData = FigureMeta & {
  /** ISO dates (`YYYY-MM-DD`). */
  tasks: readonly GanttTask[];
  today: string;
  start?: string;
  end?: string;
};

/* ------------------------------------------------------------- quadrant -- */

export type QuadrantItem = { label: string; x: number; y: number };

export type QuadrantData = FigureMeta & {
  items: readonly QuadrantItem[];
  /** Top-left, top-right, bottom-left, bottom-right. */
  quadrants: readonly [string, string, string, string];
  xLabel?: string;
  yLabel?: string;
};

/* --------------------------------------------------------------- specs -- */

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
] as const;

export type FigureKind = (typeof FIGURE_KINDS)[number];

type FigureSpecMeta = {
  caption?: string;
  className?: string;
  ariaLabel?: string;
};

/** The discriminated union FigureBlock dispatches on. */
export type FigureSpec =
  | (FigureSpecMeta & { kind: "bar"; data: BarData })
  | (FigureSpecMeta & { kind: "line"; data: LineData })
  | (FigureSpecMeta & { kind: "waterfall"; data: WaterfallData })
  | (FigureSpecMeta & { kind: "stacked-bar"; data: StackedBarData })
  | (FigureSpecMeta & { kind: "pie"; data: PieData })
  | (FigureSpecMeta & { kind: "scatter"; data: ScatterData })
  | (FigureSpecMeta & { kind: "timeline"; data: TimelineData })
  | (FigureSpecMeta & { kind: "tree"; data: TreeData })
  | (FigureSpecMeta & { kind: "flow"; data: FlowData })
  | (FigureSpecMeta & { kind: "matrix"; data: MatrixData })
  | (FigureSpecMeta & { kind: "balance-sheet"; data: BalanceSheetData })
  | (FigureSpecMeta & { kind: "ledger"; data: LedgerData })
  | (FigureSpecMeta & { kind: "gantt"; data: GanttData })
  | (FigureSpecMeta & { kind: "quadrant"; data: QuadrantData });
