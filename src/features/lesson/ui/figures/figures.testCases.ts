import type { ComponentType } from "react";
import { BalanceSheetFigure } from "./BalanceSheetFigure";
import { BarFigure } from "./BarFigure";
import { FlowFigure } from "./FlowFigure";
import { GanttFigure } from "./GanttFigure";
import { LedgerFigure } from "./LedgerFigure";
import { LineFigure } from "./LineFigure";
import { MatrixFigure } from "./MatrixFigure";
import { PieFigure } from "./PieFigure";
import { QuadrantFigure } from "./QuadrantFigure";
import { ScatterFigure } from "./ScatterFigure";
import { StackedBarFigure } from "./StackedBarFigure";
import { TimelineFigure } from "./TimelineFigure";
import { TreeFigure } from "./TreeFigure";
import { WaterfallFigure } from "./WaterfallFigure";

/** The primitives take different data types; the table only needs the shape. */
export type AnyFigure = ComponentType<{
  data: unknown;
  ariaLabel?: string;
  className?: string;
  caption?: string;
}>;

export type FigureCase = {
  name: string;
  Figure: AnyFigure;
  data: unknown;
  empty: unknown;
};

const figure = (name: string, Figure: unknown, data: unknown, empty: unknown) => ({
  name,
  Figure: Figure as AnyFigure,
  data,
  empty,
});

export const CASES: FigureCase[] = [
  figure("BarFigure", BarFigure, {
    unit: "₹ crore",
    groups: [
      { label: "Q1", values: [12] },
      { label: "Q2", values: [18] },
      { label: "Q3", values: [9] },
    ],
  }, { groups: [] }),
  figure("LineFigure", LineFigure, {
    series: [
      {
        name: "Revenue",
        points: [
          { label: "2021", value: 10 },
          { label: "2022", value: 14 },
          { label: "2023", value: 13 },
        ],
      },
    ],
  }, { series: [] }),
  figure("WaterfallFigure", WaterfallFigure, {
    startLabel: "Opening",
    start: 100,
    steps: [
      { label: "Sales", delta: 40 },
      { label: "Costs", delta: -25 },
    ],
    endLabel: "Closing",
  }, { startLabel: "Opening", start: 0, steps: [] }),
  figure("StackedBarFigure", StackedBarFigure, {
    series: ["Direct", "Indirect"],
    bars: [
      { label: "2023", values: [60, 40] },
      { label: "2024", values: [70, 50] },
    ],
  }, { series: [], bars: [] }),
  figure("PieFigure", PieFigure, {
    slices: [
      { label: "Salaries", value: 55 },
      { label: "Materials", value: 30 },
      { label: "Other", value: 15 },
    ],
  }, { slices: [] }),
  figure("ScatterFigure", ScatterFigure, {
    points: [
      { x: 1, y: 2, label: "A" },
      { x: 2, y: 4, label: "B" },
      { x: 3, y: 5, label: "C" },
      { x: 4, y: 8, label: "D" },
    ],
    xLabel: "Outlay",
    yLabel: "Return",
    trend: true,
  }, { points: [] }),
  figure("TimelineFigure", TimelineFigure, {
    events: [
      { date: "1947", label: "Independence" },
      { date: "1950", label: "Republic" },
      { date: "1991", label: "Liberalisation" },
    ],
  }, { events: [] }),
  figure("TreeFigure", TreeFigure, {
    root: {
      label: "Taxes",
      children: [
        { label: "Direct", children: [{ label: "Income" }, { label: "Corporate" }] },
        { label: "Indirect", children: [{ label: "GST" }] },
      ],
    },
  }, { root: { label: "" } }),
  figure("FlowFigure", FlowFigure, {
    nodes: [
      { id: "a", label: "Assess" },
      { id: "b", label: "Plan" },
      { id: "c", label: "Execute" },
      { id: "d", label: "Review" },
    ],
    edges: [
      { from: "a", to: "b" },
      { from: "a", to: "c" },
      { from: "b", to: "d" },
      { from: "c", to: "d", label: "sign-off" },
    ],
  }, { nodes: [], edges: [] }),
  figure("MatrixFigure", MatrixFigure, {
    rows: ["High", "Low"],
    columns: ["Certain", "Uncertain"],
    quadrantLabels: ["Plan", "Hedge", "Monitor", "Exit"],
    items: [
      { label: "Audit", row: 0, column: 0 },
      { label: "Expansion", row: 1, column: 1 },
    ],
  }, { rows: [], columns: [], items: [] }),
  figure("BalanceSheetFigure", BalanceSheetFigure, {
    unit: "₹",
    assets: [
      { label: "Fixed assets", value: 400 },
      { label: "Cash", value: 120 },
    ],
    liabilities: [{ label: "Borrowings", value: 300 }],
    equity: [{ label: "Share capital", value: 220 }],
  }, { assets: [], liabilities: [] }),
  figure("LedgerFigure", LedgerFigure, {
    title: "Cash account",
    debits: [
      { label: "Opening balance", amount: 500 },
      { label: "Receipts", amount: 250 },
    ],
    credits: [
      { label: "Payments", amount: 300 },
      { label: "Salaries", amount: 450 },
    ],
  }, { debits: [], credits: [] }),
  figure("GanttFigure", GanttFigure, {
    today: "2024-03-01",
    tasks: [
      { label: "Draft", start: "2024-01-10", end: "2024-02-10" },
      { label: "Review", start: "2024-02-11", end: "2024-03-20" },
    ],
  }, { tasks: [], today: "2024-01-01" }),
  figure("QuadrantFigure", QuadrantFigure, {
    quadrants: ["Stars", "Question marks", "Cash cows", "Dogs"],
    xLabel: "Market growth",
    yLabel: "Share",
    items: [
      { label: "Alpha", x: 0.6, y: 0.7 },
      { label: "Beta", x: -0.4, y: 0.5 },
      { label: "Gamma", x: -0.2, y: -0.6 },
    ],
  }, { items: [], quadrants: ["", "", "", ""] }),
];

/**
 * A one-item version of the sample, to exercise the degenerate scale on every
 * figure without hand-writing fourteen more objects.
 */
export function single(data: unknown): unknown {
  if (typeof data !== "object" || data === null) return data;
  const source = data as Record<string, unknown>;
  const trim = (value: unknown) => (Array.isArray(value) ? value.slice(0, 1) : value);
  const copy: Record<string, unknown> = { ...source };
  for (const key of [
    "groups",
    "series",
    "steps",
    "bars",
    "slices",
    "points",
    "events",
    "nodes",
    "rows",
    "columns",
    "items",
    "assets",
    "liabilities",
    "debits",
    "credits",
    "tasks",
    "quadrants",
    "edges",
  ]) {
    if (key in copy) copy[key] = trim(copy[key]);
  }
  if ("root" in copy) copy.root = { label: "Root" };
  if ("today" in copy) copy.today = "2024-02-01";
  if ("start" in copy && typeof copy.start === "number") copy.start = 10;
  return copy;
}
