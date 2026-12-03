import { FigureFrame, FigureLegend } from "./FigureFrame";
import {
  AXIS_FONT_SIZE,
  LABEL_FONT_SIZE,
  barOpacity,
  extentOf,
  fitText,
  formatNumber,
  legendHeight,
  niceTicks,
  scaleLinear,
  withUnit,
} from "./model/geometry";
import type { BarData, FigureProps } from "./model/types";

const WIDTH = 360;
const PLOT_HEIGHT = 150;
const MARGIN = { top: 20, right: 12, bottom: 28, left: 38 };

/**
 * Simple or grouped bars over a nominal axis. The baseline is always zero:
 * bar length carries the comparison, so cropping the axis would lie.
 */
export function BarFigure({ data, className, ariaLabel }: FigureProps<BarData>) {
  const seriesNames = data.series ?? [];
  const seriesCount = Math.max(1, seriesNames.length);
  const values = data.groups.flatMap((group) =>
    group.values.slice(0, seriesCount),
  );
  const label =
    ariaLabel ?? data.title ?? `Bar chart of ${data.groups.length} categories`;
  const plotWidth = WIDTH - MARGIN.left - MARGIN.right;
  const legendLabels = seriesCount > 1 ? seriesNames : [];
  const height =
    MARGIN.top + PLOT_HEIGHT + MARGIN.bottom + legendHeight(legendLabels, plotWidth);

  if (data.groups.length === 0 || values.length === 0) {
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

  const [min, max] = extentOf(values);
  let domainMin = Math.min(0, min);
  let domainMax = Math.max(0, max);
  const span = domainMax - domainMin;
  if (span === 0) {
    domainMax = domainMin + 1;
  } else {
    if (domainMin < 0) domainMin -= span * 0.08;
    if (domainMax > 0) domainMax += span * 0.1;
  }
  const y = scaleLinear(
    [domainMin, domainMax],
    [MARGIN.top + PLOT_HEIGHT, MARGIN.top],
  );

  const slot = plotWidth / data.groups.length;
  const barWidth = Math.min((slot * 0.7) / seriesCount, 52);
  const offset = (slot - barWidth * seriesCount) / 2;
  const showValues = slot >= 26 && barWidth >= 9;
  const baseline = y(0);

  return (
    <FigureFrame ariaLabel={label} width={WIDTH} height={height} className={className}>
      {niceTicks([domainMin, domainMax], 4).map((tick) => (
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

      {data.groups.map((group, groupIndex) => {
        const slotX = MARGIN.left + groupIndex * slot;
        return (
          <g key={`${group.label}-${groupIndex}`}>
            {group.values.slice(0, seriesCount).map((value, seriesIndex) => {
              const safe = Number.isFinite(value) ? value : 0;
              const x = slotX + offset + seriesIndex * barWidth;
              const valueY = y(safe);
              const barTop = Math.min(baseline, valueY);
              const barHeight = Math.abs(valueY - baseline);
              return (
                <g key={seriesIndex}>
                  <rect
                    x={x}
                    y={barTop}
                    width={barWidth}
                    height={barHeight}
                    opacity={barOpacity(seriesIndex)}
                  />
                  {showValues ? (
                    <text
                      x={x + barWidth / 2}
                      y={
                        safe >= 0
                          ? Math.max(MARGIN.top + 9, barTop - 4)
                          : Math.min(
                              MARGIN.top + PLOT_HEIGHT - 2,
                              barTop + barHeight + 9,
                            )
                      }
                      textAnchor="middle"
                      fontSize={LABEL_FONT_SIZE}
                      opacity={0.75}
                    >
                      {withUnit(formatNumber(safe), data.unit)}
                    </text>
                  ) : null}
                </g>
              );
            })}
            <text
              x={slotX + slot / 2}
              y={MARGIN.top + PLOT_HEIGHT + 15}
              textAnchor="middle"
              fontSize={AXIS_FONT_SIZE}
              opacity={0.62}
            >
              {fitText(group.label, slot - 4, AXIS_FONT_SIZE)}
            </text>
          </g>
        );
      })}

      {legendLabels.length > 0 ? (
        <FigureLegend
          labels={legendLabels}
          x={MARGIN.left}
          y={MARGIN.top + PLOT_HEIGHT + MARGIN.bottom}
          width={plotWidth}
        />
      ) : null}
    </FigureFrame>
  );
}
