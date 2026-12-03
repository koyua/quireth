import { FigureFrame, FigureLegend } from "./FigureFrame";
import {
  LABEL_FONT_SIZE,
  formatPercent,
  legendHeight,
  sliceOpacity,
  sum,
} from "./model/geometry";
import type { FigureProps, PieData } from "./model/types";

const WIDTH = 360;
const RADIUS = 64;
const CENTRE_X = WIDTH / 2;
const CENTRE_Y = 96;
const LEADER = 14;

type Slice = { label: string; value: number; start: number; end: number; index: number };

function polar(radius: number, degrees: number): [number, number] {
  const radians = (degrees * Math.PI) / 180;
  return [
    CENTRE_X + radius * Math.cos(radians),
    CENTRE_Y + radius * Math.sin(radians),
  ];
}

/**
 * Part-to-whole as a single pie. Percentages sit outside the rim where they do
 * not collide; the legend carries every name, including slivers too small to
 * label without overprinting.
 */
export function PieFigure({ data, className, ariaLabel }: FigureProps<PieData>) {
  const slices = data.slices.filter(
    (slice) => Number.isFinite(slice.value) && slice.value > 0,
  );
  const total = sum(slices.map((slice) => slice.value));
  const label = ariaLabel ?? data.title ?? `Pie chart of ${slices.length} segments`;
  const legend = legendHeight(
    slices.map((slice) => slice.label),
    WIDTH - 24,
  );
  const height = CENTRE_Y + RADIUS + LEADER + 18 + legend;

  if (slices.length === 0 || total <= 0) {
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

  let cursor = -90;
  const arcs: Slice[] = slices.map((slice, index) => {
    const start = cursor;
    const end = start + (slice.value / total) * 360;
    cursor = end;
    return { ...slice, start, end, index };
  });

  const lastLabelY: Record<"left" | "right", number> = {
    left: Number.NEGATIVE_INFINITY,
    right: Number.NEGATIVE_INFINITY,
  };

  return (
    <FigureFrame ariaLabel={label} width={WIDTH} height={height} className={className}>
      {arcs.length === 1 ? (
        <circle cx={CENTRE_X} cy={CENTRE_Y} r={RADIUS} opacity={sliceOpacity(0)} />
      ) : (
        arcs.map((arc) => {
          const [startX, startY] = polar(RADIUS, arc.start);
          const [endX, endY] = polar(RADIUS, arc.end);
          const large = arc.end - arc.start > 180 ? 1 : 0;
          return (
            <path
              key={arc.index}
              d={`M${CENTRE_X} ${CENTRE_Y}L${startX} ${startY}A${RADIUS} ${RADIUS} 0 ${large} 1 ${endX} ${endY}Z`}
              fill="currentColor"
              opacity={sliceOpacity(arc.index)}
              stroke="currentColor"
              strokeWidth={0.75}
              strokeOpacity={0.25}
            />
          );
        })
      )}

      {arcs.map((arc) => {
        const mid = (arc.start + arc.end) / 2;
        const share = (arc.value / total) * 100;
        if (share < 4) return null;
        const right = Math.cos((mid * Math.PI) / 180) >= 0;
        const side = right ? "right" : "left";
        const [tipX, tipY] = polar(RADIUS + 3, mid);
        const [textX, textY] = polar(RADIUS + LEADER, mid);
        if (Math.abs(textY - lastLabelY[side]) < 12) return null;
        lastLabelY[side] = textY;
        return (
          <g key={`label-${arc.index}`}>
            <line
              x1={tipX}
              y1={tipY}
              x2={textX}
              y2={textY}
              stroke="currentColor"
              strokeOpacity={0.3}
            />
            <text
              x={textX + (right ? 2 : -2)}
              y={textY + 3}
              textAnchor={right ? "start" : "end"}
              fontSize={LABEL_FONT_SIZE}
              opacity={0.7}
            >
              {formatPercent(arc.value, total)}
            </text>
          </g>
        );
      })}

      {arcs.length === 1 ? (
        <text
          x={CENTRE_X + RADIUS + LEADER}
          y={CENTRE_Y + 3}
          fontSize={LABEL_FONT_SIZE}
          opacity={0.7}
        >
          100%
        </text>
      ) : null}

      <FigureLegend
        labels={slices.map((slice) => slice.label)}
        x={12}
        y={CENTRE_Y + RADIUS + LEADER + 20}
        width={WIDTH - 24}
        variant="slice"
      />
    </FigureFrame>
  );
}
