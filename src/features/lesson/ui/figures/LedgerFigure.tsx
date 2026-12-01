import { FigureFrame } from "./FigureFrame";
import {
  LABEL_FONT_SIZE,
  fitText,
  formatNumber,
  sum,
  withUnit,
} from "./model/geometry";
import type { FigureProps, LedgerData, LedgerEntry } from "./model/types";

const WIDTH = 360;
const MARGIN = 12;
const MID = WIDTH / 2;
const RULE_Y = 40;
const ROW_TOP = 58;
const ROW_HEIGHT = 17;
const AMOUNT_WIDTH = 52;

function Entries({
  entries,
  x,
  unit,
  side,
}: {
  entries: readonly LedgerEntry[];
  x: number;
  unit?: string;
  side: "debit" | "credit";
}) {
  const amountX = side === "debit" ? MID - 10 : WIDTH - MARGIN;
  const labelLimit =
    (side === "debit" ? MID - 10 : WIDTH - MARGIN) - x - AMOUNT_WIDTH - 8;
  return (
    <>
      {entries.map((entry, index) => (
        <g key={`${entry.label}-${index}`}>
          <text
            x={x}
            y={ROW_TOP + index * ROW_HEIGHT}
            fontSize={LABEL_FONT_SIZE}
            opacity={0.78}
          >
            {fitText(entry.label, labelLimit, LABEL_FONT_SIZE)}
          </text>
          <text
            x={amountX}
            y={ROW_TOP + index * ROW_HEIGHT}
            textAnchor="end"
            fontSize={LABEL_FONT_SIZE}
            opacity={0.82}
          >
            {withUnit(formatNumber(entry.amount), unit)}
          </text>
        </g>
      ))}
    </>
  );
}

/**
 * A ledger account in T form: debits left, credits right, one rule under the
 * header and the conventional double rule under each side's total.
 */
export function LedgerFigure({ data, className, ariaLabel }: FigureProps<LedgerData>) {
  const rows = Math.max(data.debits.length, data.credits.length);
  const debitTotal = sum(data.debits.map((entry) => entry.amount));
  const creditTotal = sum(data.credits.map((entry) => entry.amount));
  const label = ariaLabel ?? data.title ?? "Ledger account";
  const empty = data.debits.length === 0 && data.credits.length === 0;

  if (empty) {
    return (
      <FigureFrame
        ariaLabel={label}
        width={WIDTH}
        height={140}
        className={className}
        empty
      />
    );
  }

  const totalRule = ROW_TOP + rows * ROW_HEIGHT + 2;
  const totalBaseline = totalRule + 16;
  const doubleA = totalBaseline + 4;
  const doubleB = totalBaseline + 7;
  const height = doubleB + 8;

  return (
    <FigureFrame ariaLabel={label} width={WIDTH} height={height} className={className}>
      {data.title ? (
        <text x={WIDTH / 2} y={16} textAnchor="middle" fontSize={11} opacity={0.8}>
          {fitText(data.title, WIDTH - 24, 11)}
        </text>
      ) : null}

      <text x={MARGIN} y={34} fontSize={LABEL_FONT_SIZE + 0.5} opacity={0.6}>
        Dr.
      </text>
      <text x={MID + 10} y={34} fontSize={LABEL_FONT_SIZE + 0.5} opacity={0.6}>
        Cr.
      </text>

      <line
        x1={MARGIN}
        x2={WIDTH - MARGIN}
        y1={RULE_Y}
        y2={RULE_Y}
        stroke="currentColor"
        strokeOpacity={0.5}
      />
      <line
        x1={MID}
        x2={MID}
        y1={RULE_Y + 4}
        y2={doubleB}
        stroke="currentColor"
        strokeOpacity={0.16}
      />

      <Entries entries={data.debits} x={MARGIN} unit={data.unit} side="debit" />
      <Entries
        entries={data.credits}
        x={MID + 10}
        unit={data.unit}
        side="credit"
      />

      <line
        x1={MARGIN}
        x2={WIDTH - MARGIN}
        y1={totalRule}
        y2={totalRule}
        stroke="currentColor"
        strokeOpacity={0.4}
      />

      <text x={MARGIN} y={totalBaseline} fontSize={LABEL_FONT_SIZE} opacity={0.5}>
        Total
      </text>
      <text
        x={MID - 10}
        y={totalBaseline}
        textAnchor="end"
        fontSize={LABEL_FONT_SIZE}
        fontWeight={500}
        opacity={0.9}
      >
        {withUnit(formatNumber(debitTotal), data.unit)}
      </text>
      <text x={MID + 10} y={totalBaseline} fontSize={LABEL_FONT_SIZE} opacity={0.5}>
        Total
      </text>
      <text
        x={WIDTH - MARGIN}
        y={totalBaseline}
        textAnchor="end"
        fontSize={LABEL_FONT_SIZE}
        fontWeight={500}
        opacity={0.9}
      >
        {withUnit(formatNumber(creditTotal), data.unit)}
      </text>

      {[doubleA, doubleB].map((y) => (
        <line
          key={y}
          x1={MARGIN}
          x2={WIDTH - MARGIN}
          y1={y}
          y2={y}
          stroke="currentColor"
          strokeOpacity={0.45}
        />
      ))}
    </FigureFrame>
  );
}
