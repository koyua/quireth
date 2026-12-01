import { FigureFrame } from "./FigureFrame";
import {
  LABEL_FONT_SIZE,
  fitText,
  formatNumber,
  sum,
  withUnit,
} from "./model/geometry";
import type {
  BalanceSheetData,
  FigureProps,
  StatementLine,
} from "./model/types";

const WIDTH = 360;
const MARGIN = 12;
const GAP = 18;
const COLUMN = (WIDTH - MARGIN * 2 - GAP) / 2;
const HEADER_Y = 16;
const RULE_Y = 22;
const ROW_TOP = 38;
const ROW_HEIGHT = 17;
const AMOUNT_WIDTH = 58;

function Rows({
  lines,
  x,
  unit,
}: {
  lines: readonly StatementLine[];
  x: number;
  unit?: string;
}) {
  return (
    <>
      {lines.map((line, index) => (
        <g key={`${line.label}-${index}`}>
          <text
            x={x}
            y={ROW_TOP + index * ROW_HEIGHT}
            fontSize={LABEL_FONT_SIZE}
            opacity={0.78}
          >
            {fitText(line.label, COLUMN - AMOUNT_WIDTH - 8, LABEL_FONT_SIZE)}
          </text>
          <text
            x={x + COLUMN}
            y={ROW_TOP + index * ROW_HEIGHT}
            textAnchor="end"
            fontSize={LABEL_FONT_SIZE}
            opacity={0.82}
          >
            {withUnit(formatNumber(line.value), unit)}
          </text>
        </g>
      ))}
    </>
  );
}

/**
 * Assets beside liabilities and equity, each column ruled and totalled like a
 * printed statement. A difference is printed quietly instead of being hidden:
 * a lesson figure must not pretend the books balance.
 */
export function BalanceSheetFigure({
  data,
  className,
  ariaLabel,
}: FigureProps<BalanceSheetData>) {
  const rightLines = [...data.liabilities, ...(data.equity ?? [])];
  const assetsTotal = sum(data.assets.map((line) => line.value));
  const rightTotal = sum(rightLines.map((line) => line.value));
  const rowCount = Math.max(data.assets.length, rightLines.length);
  const label = ariaLabel ?? data.title ?? "Balance sheet";
  const empty = data.assets.length === 0 && rightLines.length === 0;

  if (empty) {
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

  const totalRuleY = ROW_TOP + rowCount * ROW_HEIGHT + 4;
  const totalBaseline = totalRuleY + 16;
  const doubleA = totalBaseline + 4;
  const doubleB = totalBaseline + 7;
  const difference = assetsTotal - rightTotal;
  const uneven = Math.abs(difference) > 0.005;
  const height = doubleB + (uneven ? 20 : 8);
  const rightX = MARGIN + COLUMN + GAP;

  return (
    <FigureFrame ariaLabel={label} width={WIDTH} height={height} className={className}>
      <text x={MARGIN} y={HEADER_Y} fontSize={11} opacity={0.7}>
        Assets
      </text>
      <text x={rightX} y={HEADER_Y} fontSize={11} opacity={0.7}>
        {fitText("Liabilities and equity", COLUMN, 11)}
      </text>
      <line
        x1={MARGIN}
        x2={MARGIN + COLUMN}
        y1={RULE_Y}
        y2={RULE_Y}
        stroke="currentColor"
        strokeOpacity={0.4}
      />
      <line
        x1={rightX}
        x2={rightX + COLUMN}
        y1={RULE_Y}
        y2={RULE_Y}
        stroke="currentColor"
        strokeOpacity={0.4}
      />

      <Rows lines={data.assets} x={MARGIN} unit={data.unit} />
      <Rows lines={rightLines} x={rightX} unit={data.unit} />

      {[MARGIN, rightX].map((x) => (
        <line
          key={x}
          x1={x}
          x2={x + COLUMN}
          y1={totalRuleY}
          y2={totalRuleY}
          stroke="currentColor"
          strokeOpacity={0.4}
        />
      ))}

      <text x={MARGIN} y={totalBaseline} fontSize={LABEL_FONT_SIZE} opacity={0.55}>
        Total
      </text>
      <text
        x={MARGIN + COLUMN}
        y={totalBaseline}
        textAnchor="end"
        fontSize={LABEL_FONT_SIZE}
        fontWeight={500}
        opacity={0.9}
      >
        {withUnit(formatNumber(assetsTotal), data.unit)}
      </text>
      <text x={rightX} y={totalBaseline} fontSize={LABEL_FONT_SIZE} opacity={0.55}>
        Total
      </text>
      <text
        x={rightX + COLUMN}
        y={totalBaseline}
        textAnchor="end"
        fontSize={LABEL_FONT_SIZE}
        fontWeight={500}
        opacity={0.9}
      >
        {withUnit(formatNumber(rightTotal), data.unit)}
      </text>

      {[doubleA, doubleB].map((y) => (
        <g key={y}>
          <line
            x1={MARGIN}
            x2={MARGIN + COLUMN}
            y1={y}
            y2={y}
            stroke="currentColor"
            strokeOpacity={0.45}
          />
          <line
            x1={rightX}
            x2={rightX + COLUMN}
            y1={y}
            y2={y}
            stroke="currentColor"
            strokeOpacity={0.45}
          />
        </g>
      ))}

      {uneven ? (
        <text
          x={WIDTH / 2}
          y={doubleB + 14}
          textAnchor="middle"
          fontSize={9}
          opacity={0.55}
        >
          Difference: {withUnit(formatNumber(Math.abs(difference)), data.unit)}
        </text>
      ) : null}
    </FigureFrame>
  );
}
