import { FigureFrame } from "./FigureFrame";
import {
  AXIS_FONT_SIZE,
  LABEL_FONT_SIZE,
  clipSegment,
  extentOf,
  fitText,
  formatNumber,
  niceTicks,
  padDomain,
  scaleLinear,
} from "./model/geometry";
import type { FigureProps, ScatterData } from "./model/types";

const WIDTH = 360;
const PLOT_HEIGHT = 150;
const MARGIN = { top: 16, right: 16, bottom: 46, left: 46 };

/** Two numeric axes, one dot per observation, and an optional fit line. */
export function ScatterFigure({
  data,
  className,
  ariaLabel,
}: FigureProps<ScatterData>) {
  const points = data.points.filter(
    (point) => Number.isFinite(point.x) && Number.isFinite(point.y),
  );
  const label = ariaLabel ?? data.title ?? `Scatter plot of ${points.length} points`;
  const plotWidth = WIDTH - MARGIN.left - MARGIN.right;
  const plotTop = MARGIN.top;
  const plotBottom = MARGIN.top + PLOT_HEIGHT;
  const height = plotBottom + MARGIN.bottom;

  if (points.length === 0) {
    return (
      <FigureFrame
        ariaLabel={label}
        width={WIDTH}
        height={190}
        className={className}
        empty
      />
    );
  }

  const xDomain = padDomain(
    extentOf(points.map((point) => point.x)),
    0.1,
  );
  const yDomain = padDomain(
    extentOf(points.map((point) => point.y)),
    0.1,
  );
  const xOf = scaleLinear(xDomain, [MARGIN.left, WIDTH - MARGIN.right]);
  const yOf = scaleLinear(yDomain, [plotBottom, plotTop]);

  let trend: { x1: number; y1: number; x2: number; y2: number } | null = null;
  if (data.trend && points.length >= 2) {
    const meanX = points.reduce((total, point) => total + point.x, 0) / points.length;
    const meanY = points.reduce((total, point) => total + point.y, 0) / points.length;
    let covariance = 0;
    let variance = 0;
    for (const point of points) {
      covariance += (point.x - meanX) * (point.y - meanY);
      variance += (point.x - meanX) ** 2;
    }
    if (variance > 0) {
      const slope = covariance / variance;
      const intercept = meanY - slope * meanX;
      trend = clipSegment(
        {
          x1: xDomain[0],
          y1: intercept + slope * xDomain[0],
          x2: xDomain[1],
          y2: intercept + slope * xDomain[1],
        },
        { x: MARGIN.left, y: plotTop, width: plotWidth, height: PLOT_HEIGHT },
      );
    }
  }

  const showLabels = points.length <= 8;

  return (
    <FigureFrame ariaLabel={label} width={WIDTH} height={height} className={className}>
      {niceTicks(yDomain, 4).map((tick) => (
        <g key={`y-${tick}`}>
          <line
            x1={MARGIN.left}
            x2={WIDTH - MARGIN.right}
            y1={yOf(tick)}
            y2={yOf(tick)}
            stroke="currentColor"
            strokeOpacity={0.1}
          />
          <text
            x={MARGIN.left - 6}
            y={yOf(tick) + 3}
            textAnchor="end"
            fontSize={LABEL_FONT_SIZE}
            opacity={0.58}
          >
            {formatNumber(tick)}
          </text>
        </g>
      ))}

      {niceTicks(xDomain, 4).map((tick) => (
        <g key={`x-${tick}`}>
          <line
            x1={xOf(tick)}
            x2={xOf(tick)}
            y1={plotTop}
            y2={plotBottom}
            stroke="currentColor"
            strokeOpacity={0.06}
          />
          <text
            x={xOf(tick)}
            y={plotBottom + 14}
            textAnchor="middle"
            fontSize={LABEL_FONT_SIZE}
            opacity={0.58}
          >
            {formatNumber(tick)}
          </text>
        </g>
      ))}

      {trend ? (
        <line
          x1={trend.x1}
          y1={trend.y1}
          x2={trend.x2}
          y2={trend.y2}
          stroke="currentColor"
          strokeOpacity={0.45}
          strokeWidth={1.2}
          strokeDasharray="5 3"
        />
      ) : null}

      {points.map((point, index) => {
        const px = xOf(point.x);
        const py = yOf(point.y);
        const toRight = px < WIDTH - MARGIN.right - 62;
        return (
          <g key={`${point.x}-${point.y}-${index}`}>
            <circle cx={px} cy={py} r={3} opacity={0.68} />
            {showLabels && point.label ? (
              <text
                x={px + (toRight ? 5 : -5)}
                y={py - 5}
                textAnchor={toRight ? "start" : "end"}
                fontSize={LABEL_FONT_SIZE}
                opacity={0.65}
              >
                {fitText(point.label, 60, LABEL_FONT_SIZE)}
              </text>
            ) : null}
          </g>
        );
      })}

      {data.xLabel ? (
        <text
          x={MARGIN.left + plotWidth / 2}
          y={height - 8}
          textAnchor="middle"
          fontSize={AXIS_FONT_SIZE}
          opacity={0.6}
        >
          {data.xLabel}
        </text>
      ) : null}
      {data.yLabel ? (
        <text
          transform={`translate(12 ${plotTop + PLOT_HEIGHT / 2}) rotate(-90)`}
          textAnchor="middle"
          fontSize={AXIS_FONT_SIZE}
          opacity={0.6}
        >
          {data.yLabel}
        </text>
      ) : null}
    </FigureFrame>
  );
}
