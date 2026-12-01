import { FigureFrame } from "./FigureFrame";
import { AXIS_FONT_SIZE, fitText } from "./model/geometry";
import type { FigureProps, TimelineData } from "./model/types";

const WIDTH = 360;
const HEIGHT = 116;
const AXIS_Y = 64;
const EDGE = 20;

/**
 * Events along a horizontal axis. Labels alternate above and below so a dense
 * span still reads, and each date sits beside its own label rather than in a
 * single crowded tick row.
 */
export function TimelineFigure({
  data,
  className,
  ariaLabel,
}: FigureProps<TimelineData>) {
  const label =
    ariaLabel ?? data.title ?? `Timeline of ${data.events.length} events`;

  if (data.events.length === 0) {
    return (
      <FigureFrame
        ariaLabel={label}
        width={WIDTH}
        height={110}
        className={className}
        empty
      />
    );
  }

  const slot = (WIDTH - EDGE * 2) / data.events.length;
  const xOf = (index: number) =>
    data.events.length === 1
      ? WIDTH / 2
      : EDGE + (index + 0.5) * slot;

  return (
    <FigureFrame ariaLabel={label} width={WIDTH} height={HEIGHT} className={className}>
      <line
        x1={EDGE - 6}
        x2={WIDTH - 14}
        y1={AXIS_Y}
        y2={AXIS_Y}
        stroke="currentColor"
        strokeOpacity={0.4}
      />
      <path
        d={`M${WIDTH - 16} ${AXIS_Y - 4}L${WIDTH - 7} ${AXIS_Y}L${WIDTH - 16} ${AXIS_Y + 4}`}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.2}
        strokeOpacity={0.5}
      />

      {data.events.map((event, index) => {
        const x = xOf(index);
        const above = index % 2 === 0;
        return (
          <g key={`${event.date}-${index}`}>
            <line
              x1={x}
              x2={x}
              y1={AXIS_Y - 4}
              y2={AXIS_Y + 4}
              stroke="currentColor"
              strokeOpacity={0.35}
            />
            <circle cx={x} cy={AXIS_Y} r={2.5} opacity={0.7} />
            <text
              x={x}
              y={above ? 30 : 97}
              textAnchor="middle"
              fontSize={AXIS_FONT_SIZE}
              opacity={0.78}
            >
              {fitText(event.label, slot - 6, AXIS_FONT_SIZE)}
            </text>
            <text
              x={x}
              y={above ? 43 : 84}
              textAnchor="middle"
              fontSize={9}
              opacity={0.55}
            >
              {fitText(event.date, slot - 6, 9)}
            </text>
          </g>
        );
      })}
    </FigureFrame>
  );
}
