import { FigureFrame, FigureLegend } from "./FigureFrame";
import {
  AXIS_FONT_SIZE,
  LABEL_FONT_SIZE,
  barOpacity,
  fitText,
  formatNumber,
  legendHeight,
  niceTicks,
  scaleLinear,
  withUnit,
} from "./model/geometry";
import type { FigureProps, StackedBarData } from "./model/types";

const WIDTH = 360;
const PLOT_HEIGHT = 150;
const MARGIN = { top: 22, right: 12, bottom: 28, left: 38 };

type Segment = { value: number; start: number; end: number; index: number };

/**
 * One bar per category, split into named segments. Segment values print inside
 * a slice only when it is tall enough to hold the text; the legend and the
 * total above the bar carry the rest.
 */
export function StackedBarFigure({
  data,
  className,
  ariaLabel,
}: FigureProps<StackedBarData>) {
  const rows = data.bars.map((bar) => {
    let total = 0;
    const segments: Segment[] = data.series.map((_, index) => {
      const raw = bar.values[index] ?? 0;
      const value = Number.isFinite(raw) && raw > 0 ? raw : 0;
      const segment = { value, start: total, end: total + value, index };
      total += value;
      return segment;
    });
    return { label: bar.label, segments, total };
  });

  const label =
    ariaLabel ?? data.title ?? `Stacked bar chart of ${data.bars.length} categories`;
  const plotWidth = WIDTH - MARGIN.left - MARGIN.right;
  const height =
    MARGIN.top + PLOT_HEIGHT + MARGIN.bottom + legendHeight(data.series, plotWidth);
  const maxTotal = Math.max(0, ...rows.map((row) => row.total));

  if (data.bars.length === 0 || data.series.length === 0) {
    return (
      <FigureFrame
        ariaLabel={label}
        width={WIDTH}
        height={160}
        className={className}
        empty
      />
    );
  }

  const domain: [number, number] = [0, maxTotal > 0 ? maxTotal * 1.12 : 1];
  const y = scaleLinear(domain, [MARGIN.top + PLOT_HEIGHT, MARGIN.top]);
  const slot = plotWidth / data.bars.length;
  const barWidth = Math.min(slot * 0.58, 46);
  const baseline = y(0);

  return (
    <FigureFrame ariaLabel={label} width={WIDTH} height={height} className={className}>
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

      <line
        x1={MARGIN.left}
        x2={WIDTH - MARGIN.right}
        y1={baseline}
        y2={baseline}
        stroke="currentColor"
        strokeOpacity={0.5}
      />

      {rows.map((row, rowIndex) => {
        const slotX = MARGIN.left + rowIndex * slot;
        const x = slotX + (slot - barWidth) / 2;
        return (
          <g key={`${row.label}-${rowIndex}`}>
            {row.segments.map((segment) => {
              if (segment.value <= 0) return null;
              const segmentTop = y(segment.end);
              const height = Math.max(0, y(segment.start) - segmentTop);
              const gap = height > 2 ? 0.8 : 0;
              const opacity = barOpacity(segment.index);
              return (
                <g key={segment.index}>
                  <rect
                    x={x}
                    y={segmentTop + gap / 2}
                    width={barWidth}
                    height={Math.max(0.4, height - gap)}
                    opacity={opacity}
                  />
                  {height >= 13 && barWidth >= 26 ? (
                    <text
                      x={x + barWidth / 2}
                      y={segmentTop + height / 2 + 3}
                      textAnchor="middle"
                      fontSize={LABEL_FONT_SIZE}
                      fill={
                        opacity >= 0.45
                          ? "var(--color-background-base)"
                          : "currentColor"
                      }
                      opacity={opacity >= 0.45 ? 1 : 0.78}
                    >
                      {formatNumber(segment.value)}
                    </text>
                  ) : null}
                </g>
              );
            })}
            <text
              x={slotX + slot / 2}
              y={Math.max(MARGIN.top + 10, y(row.total) - 5)}
              textAnchor="middle"
              fontSize={LABEL_FONT_SIZE}
              opacity={0.72}
            >
              {withUnit(formatNumber(row.total), data.unit)}
            </text>
            <text
              x={slotX + slot / 2}
              y={MARGIN.top + PLOT_HEIGHT + 15}
              textAnchor="middle"
              fontSize={AXIS_FONT_SIZE}
              opacity={0.62}
            >
              {fitText(row.label, slot - 4, AXIS_FONT_SIZE)}
            </text>
          </g>
        );
      })}

      <FigureLegend
        labels={data.series}
        x={MARGIN.left}
        y={MARGIN.top + PLOT_HEIGHT + MARGIN.bottom}
        width={plotWidth}
      />
    </FigureFrame>
  );
}
