import { FigureFrame } from "./FigureFrame";
import { fitText } from "./model/geometry";
import type { FigureProps, TreeNode, TreeData } from "./model/types";

const WIDTH = 360;
const MARGIN = 12;
const TOP = 16;
const ROW_HEIGHT = 42;
const BOX_HEIGHT = 20;
const MAX_DEPTH = 7;
const FONT_SIZE = 9.5;

type Placed = { node: TreeNode; depth: number; leafX: number };

/**
 * A hierarchy drawn the way a textbook prints one: an orthogonal elbow from
 * each parent down to a bus over its children. Labels shorten to fit their
 * column, so a wide tree collapses its text rather than overflowing.
 */
export function TreeFigure({ data, className, ariaLabel }: FigureProps<TreeData>) {
  const placed: Placed[] = [];
  let leafCount = 0;

  const walk = (node: TreeNode, depth: number): number => {
    const children = depth < MAX_DEPTH ? (node.children ?? []) : [];
    if (children.length === 0) {
      const leafX = leafCount;
      leafCount += 1;
      placed.push({ node, depth, leafX });
      return leafX;
    }
    let first = 0;
    let last = 0;
    children.forEach((child, index) => {
      const childX = walk(child, depth + 1);
      if (index === 0) first = childX;
      last = childX;
    });
    const leafX = (first + last) / 2;
    placed.push({ node, depth, leafX });
    return leafX;
  };

  if (data.root) walk(data.root, 0);

  const label = ariaLabel ?? data.title ?? `Tree diagram with ${leafCount} leaves`;

  if (leafCount === 0) {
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

  const maxDepth = Math.max(...placed.map((entry) => entry.depth));
  const plotWidth = WIDTH - MARGIN * 2;
  const slot = plotWidth / leafCount;
  const boxWidth = Math.max(10, Math.min(slot - 6, 128));
  const xOf = (entry: Placed) => MARGIN + (entry.leafX + 0.5) * slot;
  const yOf = (depth: number) => TOP + depth * ROW_HEIGHT;
  const byNode = new Map<TreeNode, Placed>(
    placed.map((entry) => [entry.node, entry] as const),
  );
  const height = yOf(maxDepth) + BOX_HEIGHT + 8;

  return (
    <FigureFrame ariaLabel={label} width={WIDTH} height={height} className={className}>
      {placed.map((parent, parentIndex) => {
        const children = parent.node.children ?? [];
        if (children.length === 0 || parent.depth >= MAX_DEPTH) return null;
        const parentX = xOf(parent);
        const parentBottom = yOf(parent.depth) + BOX_HEIGHT;
        const childTop = yOf(parent.depth + 1);
        const bus = parentBottom + (childTop - parentBottom) / 2;
        return children.map((child, childIndex) => {
          const childEntry = byNode.get(child);
          if (!childEntry) return null;
          return (
            <path
              key={`${parentIndex}-${childIndex}`}
              d={`M${parentX} ${parentBottom}V${bus}H${xOf(childEntry)}V${childTop}`}
              fill="none"
              stroke="currentColor"
              strokeOpacity={0.28}
            />
          );
        });
      })}

      {placed.map((entry, index) => {
        const x = xOf(entry);
        const y = yOf(entry.depth);
        return (
          <g key={index}>
            <title>{entry.node.label}</title>
            <rect
              x={x - boxWidth / 2}
              y={y}
              width={boxWidth}
              height={BOX_HEIGHT}
              rx={3}
              fill="none"
              stroke="currentColor"
              strokeOpacity={entry.depth === 0 ? 0.5 : 0.3}
            />
            <text
              x={x}
              y={y + BOX_HEIGHT / 2 + 3.4}
              textAnchor="middle"
              fontSize={FONT_SIZE}
              opacity={0.8}
            >
              {fitText(entry.node.label, boxWidth - 10, FONT_SIZE)}
            </text>
          </g>
        );
      })}
    </FigureFrame>
  );
}
