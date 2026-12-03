import { FigureFrame, FigureLegend, SeriesMarker } from "./FigureFrame";
import {
  AXIS_FONT_SIZE,
  LABEL_FONT_SIZE,
  extentOf,
  fitText,
  formatNumber,
  legendHeight,
  niceTicks,
  padDomain,
  scaleLinear,
  seriesStyle,
} from "./model/geometry";
import type { FigureProps, LineData } from "./model/types";

const WIDTH = 360;
const PLOT_HEIGHT = 150;
const MARGIN = { top: 22, right: 14, bottom: 30, left: 42 };

type DrawnPoint = { x: number; y: number };

/**
 * Unsmooth polylines: text-book lines join the measured points with straight
 * segments. Missing labels break the line instead of interpolating over them.
 */
export function LineFigure({ data, className, ariaLabel }: FigureProps<LineData>) {
  const labels: string[] = [];
  for (const series of data.series) {
    for (const point of series.points) {
      if (!labels.includes(point.label)) labels.push(point.label);
    }
  }
  const values: number[] = [];
  for (const series of data.series) {
    for (const point of series.points) {
      if (Number.isFinite(point.value)) values.push(point.value);
    }
  }

  const label = ariaLabel ?? data.title ?? `Line chart of ${labels.length} points`;
  const plotWidth = WIDTH - MARGIN.left - MARGIN.right;
  const legendLabels =
    data.series.length > 1
      ? data.series.map((series, index) => series.name ?? `Series ${index + 1}`)
      : [];
  const height =
    MARGIN.top + PLOT_HEIGHT + MARGIN.bottom + legendHeight(legendLabels, plotWidth);

  if (data.series.length === 0 || labels.length === 0 || values.length === 0) {
    return (
      <FigureFrame
        ariaLabel={label}
        width={WIDTH}
        height={150}
        className={className}
        empty
      />
    );
  }

  const domain = padDomain(extentOf(values), 0.12);
  const y = scaleLinear(domain, [MARGIN.top + PLOT_HEIGHT, MARGIN.top]);
  const centre = MARGIN.left + plotWidth / 2;
  const xOf =
    labels.length === 1
      ? () => centre
      : scaleLinear([0, labels.length - 1], [MARGIN.left, WIDTH - MARGIN.right]);
  const slot = plotWidth / labels.length;
  const labelStep = Math.max(1, Math.ceil(30 / slot));

  return (
    <FigureFrame ariaLabel={label} width={WIDTH} height={height} className={className}>
      {data.unit ? (
        <text x={MARGIN.left} y={MARGIN.top - 8} fontSize={LABEL_FONT_SIZE} opacity={0.55}>
          {data.unit}
        </text>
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

      {labels.map((text, index) =>
        index % labelStep === 0 ? (
          <text
            key={`${text}-${index}`}
            x={xOf(index)}
            y={MARGIN.top + PLOT_HEIGHT + 15}
            textAnchor="middle"
            fontSize={AXIS_FONT_SIZE}
            opacity={0.62}
          >
            {fitText(text, slot * labelStep - 4, AXIS_FONT_SIZE)}
          </text>
        ) : null,
      )}

      {data.series.map((series, seriesIndex) => {
        const style = seriesStyle(seriesIndex);
        const runs: DrawnPoint[][] = [];
        let run: DrawnPoint[] = [];
        for (const xLabel of labels) {
          const point = series.points.find((candidate) => candidate.label === xLabel);
          if (!point || !Number.isFinite(point.value)) {
            if (run.length > 0) runs.push(run);
            run = [];
            continue;
          }
          const index = labels.indexOf(xLabel);
          run.push({ x: xOf(index), y: y(point.value) });
        }
        if (run.length > 0) runs.push(run);
        return (
          <g key={`${series.name ?? "series"}-${seriesIndex}`}>
            {runs.map((points, runIndex) =>
              points.length > 1 ? (
                <polyline
                  key={runIndex}
                  points={points.map((point) => `${point.x},${point.y}`).join(" ")}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.6}
                  strokeOpacity={style.opacity}
                  strokeDasharray={style.dash}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              ) : null,
            )}
            {runs.flat().map((point, pointIndex) => (
              <SeriesMarker
                key={`dot-${pointIndex}`}
                x={point.x}
                y={point.y}
                style={style}
              />
            ))}
          </g>
        );
      })}

      {legendLabels.length > 0 ? (
        <FigureLegend
          labels={legendLabels}
          x={MARGIN.left}
          y={MARGIN.top + PLOT_HEIGHT + MARGIN.bottom}
          width={plotWidth}
          variant="line"
        />
      ) : null}
    </FigureFrame>
  );
}
