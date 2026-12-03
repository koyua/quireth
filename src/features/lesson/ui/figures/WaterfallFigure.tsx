import { useId } from "react";
import { FigureFrame } from "./FigureFrame";
import {
  AXIS_FONT_SIZE,
  LABEL_FONT_SIZE,
  fitText,
  formatNumber,
  niceTicks,
  scaleLinear,
  withUnit,
} from "./model/geometry";
import type { FigureProps, WaterfallData } from "./model/types";

const WIDTH = 360;
const PLOT_HEIGHT = 140;
const MARGIN = { top: 30, right: 12, bottom: 28, left: 38 };

type Level = {
  label: string;
  from: number;
  to: number;
  delta?: number;
  kind: "start" | "delta" | "end";
};

function signed(value: number): string {
  return `${value >= 0 ? "+" : "−"}${formatNumber(Math.abs(value))}`;
}

/**
 * The bridge between a starting total and an ending total. Downward deltas are
 * hatched as well as dimmed, so the direction survives a monochrome print.
 */
export function WaterfallFigure({
  data,
  className,
  ariaLabel,
}: FigureProps<WaterfallData>) {
  const hatchId = `wf-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const levels: Level[] = [];
  let running = data.start;
  levels.push({ label: data.startLabel, from: 0, to: running, kind: "start" });
  for (const step of data.steps) {
    if (!Number.isFinite(step.delta)) continue;
    const from = running;
    running += step.delta;
    levels.push({
      label: step.label,
      from,
      to: running,
      delta: step.delta,
      kind: "delta",
    });
  }
  levels.push({
    label: data.endLabel ?? "Total",
    from: 0,
    to: running,
    kind: "end",
  });

  const label =
    ariaLabel ??
    data.title ??
    `Waterfall from ${data.startLabel} to ${data.endLabel ?? "total"}`;
  const empty =
    data.steps.length === 0 || !Number.isFinite(data.start) || levels.length < 3;

  if (empty) {
    return (
      <FigureFrame
        ariaLabel={label}
        width={WIDTH}
        height={170}
        className={className}
        empty
      />
    );
  }

  const bounds = levels.flatMap((level) => [level.from, level.to, 0]);
  const min = Math.min(...bounds);
  const max = Math.max(...bounds);
  const span = max - min || 1;
  const domain: [number, number] = [min - span * 0.1, max + span * 0.12];
  const y = scaleLinear(domain, [MARGIN.top + PLOT_HEIGHT, MARGIN.top]);
  const plotWidth = WIDTH - MARGIN.left - MARGIN.right;
  const slot = plotWidth / levels.length;
  const barWidth = Math.min(slot * 0.56, 44);
  const hasNegative = levels.some(
    (level) => level.kind === "delta" && (level.delta ?? 0) < 0,
  );
  const showValues = slot >= 24;

  return (
    <FigureFrame ariaLabel={label} width={WIDTH} height={230} className={className}>
      {hasNegative ? (
        <defs>
          <pattern
            id={hatchId}
            width={5}
            height={5}
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <line
              x1={0}
              y1={0}
              x2={0}
              y2={5}
              stroke="currentColor"
              strokeWidth={1.4}
              opacity={0.45}
            />
          </pattern>
        </defs>
      ) : null}

      {niceTicks(domain, 4).map((tick) => (
        <g key={tick}>
          <line
            x1={MARGIN.left}
            x2={WIDTH - MARGIN.right}
            y1={y(tick)}
            y2={y(tick)}
            stroke="currentColor"
            strokeOpacity={0.1}
          />
          <text
            x={MARGIN.left - 6}
            y={y(tick) + 3}
            textAnchor="end"
            fontSize={LABEL_FONT_SIZE}
            opacity={0.58}
          >
            {formatNumber(tick)}
          </text>
        </g>
      ))}

      {levels.map((_, index) => {
        if (index === 0) return null;
        const previous = levels[index - 1];
        const fromX = MARGIN.left + (index - 1) * slot + (slot + barWidth) / 2;
        const toX = MARGIN.left + index * slot + (slot - barWidth) / 2;
        return (
          <line
            key={`link-${index}`}
            x1={fromX}
            x2={toX}
            y1={y(previous.to)}
            y2={y(previous.to)}
            stroke="currentColor"
            strokeOpacity={0.3}
            strokeDasharray="3 2"
          />
        );
      })}

      {levels.map((level, index) => {
        const slotX = MARGIN.left + index * slot;
        const x = slotX + (slot - barWidth) / 2;
        const top = y(Math.max(level.from, level.to));
        const bottom = y(Math.min(level.from, level.to));
        const barHeight = Math.max(0, bottom - top);
        const negative = level.kind === "delta" && (level.delta ?? 0) < 0;
        const opacity = level.kind === "delta" ? 0.55 : 0.8;
        return (
          <g key={`${level.label}-${index}`}>
            <rect
              x={x}
              y={top}
              width={barWidth}
              height={barHeight}
              opacity={negative ? 0.1 : opacity}
            />
            {negative ? (
              <rect
                x={x}
                y={top}
                width={barWidth}
                height={barHeight}
                fill={`url(#${hatchId})`}
              />
            ) : null}
            {showValues ? (
              <text
                x={slotX + slot / 2}
                y={Math.max(MARGIN.top + 10, top - 5)}
                textAnchor="middle"
                fontSize={LABEL_FONT_SIZE}
                opacity={0.8}
                fontWeight={level.kind === "end" ? 500 : 400}
              >
                {level.kind === "delta"
                  ? signed(level.delta ?? 0)
                  : withUnit(formatNumber(level.to), data.unit)}
              </text>
            ) : null}
            <text
              x={slotX + slot / 2}
              y={MARGIN.top + PLOT_HEIGHT + 15}
              textAnchor="middle"
              fontSize={AXIS_FONT_SIZE}
              opacity={0.62}
            >
              {fitText(level.label, slot - 4, AXIS_FONT_SIZE)}
            </text>
          </g>
        );
      })}
    </FigureFrame>
  );
}
