import { FigureFrame } from "./FigureFrame";
import { LABEL_FONT_SIZE, fitText } from "./model/geometry";
import type { FigureProps, MatrixData, MatrixItem } from "./model/types";

const WIDTH = 360;
const MARGIN = 12;
const LABEL_WIDTH = 88;
const HEADER_HEIGHT = 22;
const CELL_HEIGHT = 64;

/** A labelled grid — two-by-two or larger — with items filed into cells. */
export function MatrixFigure({
  data,
  className,
  ariaLabel,
}: FigureProps<MatrixData>) {
  const { rows, columns } = data;
  const label =
    ariaLabel ?? data.title ?? `Matrix of ${rows.length} by ${columns.length} cells`;
  const cellWidth =
    (WIDTH - MARGIN * 2 - LABEL_WIDTH) / Math.max(1, columns.length);
  const height = HEADER_HEIGHT + rows.length * CELL_HEIGHT + MARGIN;
  const empty = rows.length === 0 || columns.length === 0;

  if (empty) {
    return (
      <FigureFrame
        ariaLabel={label}
        width={WIDTH}
        height={120}
        className={className}
        empty
      />
    );
  }

  const gridX = MARGIN + LABEL_WIDTH;
  const gridWidth = columns.length * cellWidth;
  const gridHeight = rows.length * CELL_HEIGHT;
  const maxLines = Math.max(1, Math.floor((CELL_HEIGHT - 28) / 12));

  return (
    <FigureFrame ariaLabel={label} width={WIDTH} height={height} className={className}>
      {columns.map((column, columnIndex) => (
        <text
          key={`column-${columnIndex}`}
          x={gridX + columnIndex * cellWidth + cellWidth / 2}
          y={14}
          textAnchor="middle"
          fontSize={LABEL_FONT_SIZE}
          opacity={0.55}
        >
          {fitText(column, cellWidth - 6, LABEL_FONT_SIZE)}
        </text>
      ))}

      {rows.map((row, rowIndex) => {
        const cellY = HEADER_HEIGHT + rowIndex * CELL_HEIGHT;
        return (
          <g key={`row-${rowIndex}`}>
            <text
              x={gridX - 6}
              y={cellY + CELL_HEIGHT / 2 + 3}
              textAnchor="end"
              fontSize={LABEL_FONT_SIZE}
              opacity={0.6}
            >
              {fitText(row, LABEL_WIDTH - 12, LABEL_FONT_SIZE)}
            </text>
            {columns.map((_, columnIndex) => {
              const cellX = gridX + columnIndex * cellWidth;
              const quadrant = data.quadrantLabels?.[rowIndex * columns.length + columnIndex];
              const items: MatrixItem[] = data.items.filter(
                (item) => item.row === rowIndex && item.column === columnIndex,
              );
              const overflow = items.length > maxLines;
              const visible = items.slice(0, overflow ? maxLines - 1 : maxLines);
              const hidden = items.length - visible.length;
              return (
                <g key={`cell-${rowIndex}-${columnIndex}`}>
                  <rect
                    x={cellX}
                    y={cellY}
                    width={cellWidth}
                    height={CELL_HEIGHT}
                    fill="none"
                    stroke="currentColor"
                    strokeOpacity={0.22}
                  />
                  {quadrant ? (
                    <text
                      x={cellX + 7}
                      y={cellY + 14}
                      fontSize={9}
                      opacity={0.55}
                      letterSpacing={0.3}
                    >
                      {fitText(quadrant, cellWidth - 14, 9)}
                    </text>
                  ) : null}
                  {visible.map((item, itemIndex) => {
                    const lineY = cellY + 28 + itemIndex * 12;
                    return (
                      <g key={itemIndex}>
                        <circle
                          cx={cellX + 8}
                          cy={lineY - 3}
                          r={1.5}
                          opacity={0.5}
                        />
                        <text
                          x={cellX + 14}
                          y={lineY}
                          fontSize={LABEL_FONT_SIZE}
                          opacity={0.68}
                        >
                          {fitText(item.label, cellWidth - 22, LABEL_FONT_SIZE)}
                        </text>
                      </g>
                    );
                  })}
                  {hidden > 0 ? (
                    <text
                      x={cellX + 8}
                      y={cellY + 28 + visible.length * 12}
                      fontSize={8}
                      opacity={0.42}
                    >
                      +{hidden} more
                    </text>
                  ) : null}
                </g>
              );
            })}
          </g>
        );
      })}

      <rect
        x={gridX}
        y={HEADER_HEIGHT}
        width={gridWidth}
        height={gridHeight}
        fill="none"
        stroke="currentColor"
        strokeOpacity={0.38}
      />
    </FigureFrame>
  );
}
