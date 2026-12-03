/** Geometry, text fitting and ink styles shared by the lesson figures. */

export type Domain = readonly [number, number];
export type Rect = { x: number; y: number; width: number; height: number };
export type Segment = { x1: number; y1: number; x2: number; y2: number };

export const AXIS_FONT_SIZE = 10;
export const LABEL_FONT_SIZE = 9;

/** Rough advance of the UI sans at `size`; fitting must not need measurement. */
const CHAR_RATIO = 0.56;

export function textWidth(text: string, size = AXIS_FONT_SIZE): number {
  return text.length * size * CHAR_RATIO;
}

export function fitText(
  text: string,
  width: number,
  size = AXIS_FONT_SIZE,
): string {
  if (textWidth(text, size) <= width) return text;
  const capacity = Math.max(1, Math.floor(width / (size * CHAR_RATIO)));
  if (capacity <= 1) return "…";
  return `${text.slice(0, capacity - 1).trimEnd()}…`;
}

function stripZeros(text: string): string {
  return text.includes(".") ? text.replace(/0+$/, "").replace(/\.$/, "") : text;
}

/** Compact enough for axis ticks and value labels, without locale dependence. */
export function formatNumber(value: number, digits = 1): string {
  if (!Number.isFinite(value)) return "–";
  if (value === 0) return "0";
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `${stripZeros((value / 1_000_000).toFixed(digits))}M`;
  if (abs >= 10_000) return `${stripZeros((value / 1_000).toFixed(digits))}k`;
  if (abs >= 100 || Number.isInteger(value)) return String(Math.round(value));
  return stripZeros(value.toFixed(digits));
}

const CURRENCY_PREFIXES = ["₹", "$", "€", "£"];

/**
 * `₹` hugs the number, "₹ crore" puts the number between symbol and scale,
 * and a word unit follows the number: `₹12 crore`, `12 crore`, `12%`.
 */
export function withUnit(value: string, unit?: string): string {
  if (!unit) return value;
  const symbol = CURRENCY_PREFIXES.find((prefix) => unit.startsWith(prefix));
  if (symbol) {
    const rest = unit.slice(symbol.length).trim();
    return `${symbol}${value}${rest ? ` ${rest}` : ""}`;
  }
  return unit.length <= 1 ? `${unit}${value}` : `${value} ${unit}`;
}

export function sum(values: readonly number[]): number {
  let total = 0;
  for (const value of values) {
    if (Number.isFinite(value)) total += value;
  }
  return total;
}

export function extentOf(values: readonly number[]): Domain {
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (const value of values) {
    if (!Number.isFinite(value)) continue;
    if (value < min) min = value;
    if (value > max) max = value;
  }
  return min === Number.POSITIVE_INFINITY ? [0, 1] : [min, max];
}

/** Adds breathing room; a flat domain grows either side of its value. */
export function padDomain(domain: Domain, pad = 0.08): Domain {
  let [min, max] = domain;
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [0, 1];
  if (min > max) [min, max] = [max, min];
  if (min === max) {
    const delta = Math.abs(min) > 0 ? Math.abs(min) * 0.5 : 1;
    return [min - delta, max + delta];
  }
  const delta = (max - min) * pad;
  return [min - delta, max + delta];
}

export function scaleLinear(
  domain: Domain,
  range: Domain,
): (value: number) => number {
  const [d0, d1] = domain;
  const [r0, r1] = range;
  const span = d1 - d0 === 0 ? 1 : d1 - d0;
  return (value) => r0 + ((value - d0) / span) * (r1 - r0);
}

/** 1-2-5 steps, so ticks read like a printed axis rather than raw data bounds. */
export function niceTicks(domain: Domain, count = 4): number[] {
  const [min, max] = domain;
  const span = max - min;
  if (!Number.isFinite(span) || span <= 0) return [min];
  const rough = span / Math.max(1, count);
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const normalized = rough / magnitude;
  const step =
    magnitude *
    (normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10);
  const ticks: number[] = [];
  for (
    let value = Math.ceil(min / step) * step;
    value <= max + step * 1e-6;
    value += step
  ) {
    ticks.push(Number.parseFloat(value.toFixed(10)));
  }
  return ticks;
}

export function percentOf(part: number, total: number): number {
  return total === 0 ? 0 : (part / total) * 100;
}

export function formatPercent(part: number, total: number): string {
  const value = percentOf(part, total);
  if (!Number.isFinite(value)) return "0%";
  if (value >= 10) return `${Math.round(value)}%`;
  return `${Number.parseFloat(value.toFixed(1))}%`;
}

/* --------------------------------------------------------- ink styles -- */

export type SeriesStyle = {
  opacity: number;
  dash?: string;
  shape: "circle" | "square" | "diamond" | "triangle";
};

/** Monochrome series are told apart by weight and dash, never by hue. */
const SERIES_STYLES: readonly SeriesStyle[] = [
  { opacity: 0.95, shape: "circle" },
  { opacity: 0.6, shape: "square" },
  { opacity: 0.85, dash: "4 3", shape: "diamond" },
  { opacity: 0.5, dash: "1.5 3", shape: "triangle" },
  { opacity: 0.75, dash: "7 3 2 3", shape: "circle" },
];

export function seriesStyle(index: number): SeriesStyle {
  return SERIES_STYLES[index % SERIES_STYLES.length];
}

export function barOpacity(index: number): number {
  return [0.62, 0.4, 0.24, 0.14][index % 4];
}

export function sliceOpacity(index: number): number {
  return [0.72, 0.52, 0.36, 0.22, 0.13, 0.07][index % 6];
}

/* ------------------------------------------------------------ legends -- */

export type LegendPlacement = { label: string; x: number; y: number; index: number };
export type LegendLayout = { items: LegendPlacement[]; height: number };

export function layoutLegend(
  labels: readonly string[],
  width: number,
  rowHeight = 13,
): LegendLayout {
  const items: LegendPlacement[] = [];
  let x = 0;
  let row = 0;
  for (const [index, label] of labels.entries()) {
    const natural = textWidth(label, LABEL_FONT_SIZE) + 24;
    if (x > 0 && x + natural > width) {
      row += 1;
      x = 0;
    }
    const text = fitText(label, Math.max(12, width - 24), LABEL_FONT_SIZE);
    const itemWidth = Math.min(width, textWidth(text, LABEL_FONT_SIZE) + 24);
    items.push({ label: text, x, y: row * rowHeight, index });
    x += itemWidth;
  }
  return { items, height: items.length > 0 ? (row + 1) * rowHeight : 0 };
}

/** Height a horizontal legend adds below a plot, including its gap. */
export function legendHeight(labels: readonly string[], width: number): number {
  const layout = layoutLegend(labels, width);
  return layout.height > 0 ? layout.height + 8 : 0;
}

/* ----------------------------------------------------------- clipping -- */

/** Liang–Barsky clip, so a trend line stops at the plot edge. */
export function clipSegment(segment: Segment, rect: Rect): Segment | null {
  let t0 = 0;
  let t1 = 1;
  const dx = segment.x2 - segment.x1;
  const dy = segment.y2 - segment.y1;
  const edges: readonly [number, number][] = [
    [-dx, segment.x1 - rect.x],
    [dx, rect.x + rect.width - segment.x1],
    [-dy, segment.y1 - rect.y],
    [dy, rect.y + rect.height - segment.y1],
  ];
  for (const [p, q] of edges) {
    if (p === 0) {
      if (q < 0) return null;
      continue;
    }
    const r = q / p;
    if (p < 0) {
      if (r > t1) return null;
      if (r > t0) t0 = r;
    } else {
      if (r < t0) return null;
      if (r < t1) t1 = r;
    }
  }
  return {
    x1: segment.x1 + t0 * dx,
    y1: segment.y1 + t0 * dy,
    x2: segment.x1 + t1 * dx,
    y2: segment.y1 + t1 * dy,
  };
}
