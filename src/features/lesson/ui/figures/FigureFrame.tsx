import type { ReactNode } from "react";
import {
  AXIS_FONT_SIZE,
  LABEL_FONT_SIZE,
  barOpacity,
  layoutLegend,
  seriesStyle,
  sliceOpacity,
  type SeriesStyle,
} from "./model/geometry";

/**
 * The one <svg> every figure renders through. The viewBox carries the
 * intrinsic aspect ratio, preserveAspectRatio keeps the drawing true when the
 * lesson column is wider or narrower, and the empty state stays a real
 * labelled graphic rather than a blank hole.
 */
export function FigureFrame({
  ariaLabel,
  width,
  height,
  className = "",
  empty = false,
  children,
}: {
  ariaLabel: string;
  width: number;
  height: number;
  className?: string;
  empty?: boolean;
  children?: ReactNode;
}) {
  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="xMidYMid meet"
      className={`block h-auto w-full ${className}`.trim()}
      fill="currentColor"
    >
      <title>{ariaLabel}</title>
      {empty ? (
        <text
          x={width / 2}
          y={height / 2}
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize={AXIS_FONT_SIZE}
          opacity={0.45}
        >
          No data
        </text>
      ) : (
        children
      )}
    </svg>
  );
}

/** Point markers keyed to a series, so shape carries identity as well as ink. */
export function SeriesMarker({
  x,
  y,
  style,
  size = 2.6,
}: {
  x: number;
  y: number;
  style: SeriesStyle;
  size?: number;
}) {
  switch (style.shape) {
    case "square":
      return (
        <rect
          x={x - size}
          y={y - size}
          width={size * 2}
          height={size * 2}
          opacity={style.opacity}
        />
      );
    case "diamond":
      return (
        <path
          d={`M${x} ${y - size * 1.4}L${x + size * 1.4} ${y}L${x} ${y + size * 1.4}L${x - size * 1.4} ${y}Z`}
          opacity={style.opacity}
        />
      );
    case "triangle":
      return (
        <path
          d={`M${x} ${y - size * 1.4}L${x + size * 1.25} ${y + size}L${x - size * 1.25} ${y + size}Z`}
          opacity={style.opacity}
        />
      );
    default:
      return <circle cx={x} cy={y} r={size} opacity={style.opacity} />;
  }
}

/**
 * A horizontal legend under the plot. Swatches repeat the exact encoding used
 * by the marks above: a dashed line sample for line series, a filled chip for
 * stacked and grouped bars.
 */
export function FigureLegend({
  labels,
  x,
  y,
  width,
  variant = "fill",
}: {
  labels: readonly string[];
  x: number;
  y: number;
  width: number;
  variant?: "fill" | "line" | "slice";
}) {
  const layout = layoutLegend(labels, width);
  return (
    <g aria-hidden="true">
      {layout.items.map((item) => {
        const style = seriesStyle(item.index);
        const opacity =
          variant === "line"
            ? 1
            : variant === "slice"
              ? sliceOpacity(item.index)
              : barOpacity(item.index);
        return (
          <g
            key={`${item.index}-${item.label}`}
            transform={`translate(${x + item.x} ${y + item.y})`}
          >
            {variant === "line" ? (
              <line
                x1={0}
                y1={-3}
                x2={11}
                y2={-3}
                stroke="currentColor"
                strokeWidth={1.5}
                strokeOpacity={style.opacity}
                strokeDasharray={style.dash}
              />
            ) : (
              <rect x={0} y={-8} width={9} height={9} rx={1} opacity={opacity} />
            )}
            <text x={15} y={0} fontSize={LABEL_FONT_SIZE} opacity={0.6}>
              {item.label}
            </text>
          </g>
        );
      })}
    </g>
  );
}
