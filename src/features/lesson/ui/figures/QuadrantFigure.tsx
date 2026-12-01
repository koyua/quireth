import { FigureFrame } from "./FigureFrame";
import {
  AXIS_FONT_SIZE,
  LABEL_FONT_SIZE,
  fitText,
  scaleLinear,
} from "./model/geometry";
import type { FigureProps, QuadrantData } from "./model/types";

const WIDTH = 360;
const HEIGHT = 244;
const LEFT = 36;
const RIGHT = 342;
const TOP = 36;
const BOTTOM = 190;

/**
 * A field with a zero-crossing cross rather than a grid: items sit at their
 * coordinates, and each quadrant is named in its own corner.
 */
export function QuadrantFigure({
  data,
  className,
  ariaLabel,
}: FigureProps<QuadrantData>) {
  const label = ariaLabel ?? data.title ?? `Quadrant chart of ${data.items.length} items`;

  if (data.items.length === 0) {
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

  const maxAbs = Math.max(
    1,
    ...data.items.flatMap((item) => [Math.abs(item.x), Math.abs(item.y)]),
  );
  const xOf = scaleLinear([-maxAbs, maxAbs], [LEFT, RIGHT]);
  const yOf = scaleLinear([-maxAbs, maxAbs], [BOTTOM, TOP]);
  const centreX = (LEFT + RIGHT) / 2;
  const centreY = (TOP + BOTTOM) / 2;
  const quadrantWidth = RIGHT - centreX - 16;

  const corners = [
    { x: LEFT + 8, y: 20, anchor: "start" },
    { x: RIGHT - 8, y: 20, anchor: "end" },
    { x: LEFT + 8, y: BOTTOM + 18, anchor: "start" },
    { x: RIGHT - 8, y: BOTTOM + 18, anchor: "end" },
  ] as const;

  return (
    <FigureFrame ariaLabel={label} width={WIDTH} height={HEIGHT} className={className}>
      <line
        x1={LEFT}
        x2={RIGHT + 8}
        y1={centreY}
        y2={centreY}
        stroke="currentColor"
        strokeOpacity={0.4}
      />
      <path
        d={`M${RIGHT + 10} ${centreY - 4}L${RIGHT + 16} ${centreY}L${RIGHT + 10} ${centreY + 4}`}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.2}
        strokeOpacity={0.5}
      />
      <line
        x1={centreX}
        x2={centreX}
        y1={BOTTOM}
        y2={TOP - 6}
        stroke="currentColor"
        strokeOpacity={0.4}
      />
      <path
        d={`M${centreX - 4} ${TOP - 8}L${centreX} ${TOP - 14}L${centreX + 4} ${TOP - 8}`}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.2}
        strokeOpacity={0.5}
      />

      {data.quadrants.map((quadrant, index) => {
        const corner = corners[index];
        return (
          <text
            key={`${quadrant}-${index}`}
            x={corner.x}
            y={corner.y}
            textAnchor={corner.anchor}
            fontSize={LABEL_FONT_SIZE}
            opacity={0.55}
            letterSpacing={0.3}
          >
            {fitText(quadrant, quadrantWidth, LABEL_FONT_SIZE)}
          </text>
        );
      })}

      {data.items.map((item, index) => {
        const px = xOf(item.x);
        const py = yOf(item.y);
        const toRight = px < RIGHT - 64;
        return (
          <g key={`${item.label}-${index}`}>
            <circle cx={px} cy={py} r={3} opacity={0.7} />
            <text
              x={px + (toRight ? 6 : -6)}
              y={py - 5}
              textAnchor={toRight ? "start" : "end"}
              fontSize={LABEL_FONT_SIZE}
              opacity={0.7}
            >
              {fitText(item.label, 64, LABEL_FONT_SIZE)}
            </text>
          </g>
        );
      })}

      {data.xLabel ? (
        <text
          x={centreX}
          y={HEIGHT - 10}
          textAnchor="middle"
          fontSize={AXIS_FONT_SIZE}
          opacity={0.6}
        >
          {data.xLabel}
        </text>
      ) : null}
      {data.yLabel ? (
        <text
          transform={`translate(12 ${centreY}) rotate(-90)`}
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
