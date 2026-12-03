import { FigureFrame } from "./FigureFrame";
import { fitText } from "./model/geometry";
import type { FigureProps, FlowData, FlowNode } from "./model/types";

const WIDTH = 360;
const MARGIN = 12;
const TOP = 14;
const ROW = 56;
const BOX_HEIGHT = 28;
const BOX_GAP = 10;
const FONT_SIZE = 9.5;

/**
 * Layered boxes with orthogonal arrows. Layer assignment walks the longest
 * incoming path, so a branch simply puts its children side by side one row
 * below the parent.
 */
export function FlowFigure({ data, className, ariaLabel }: FigureProps<FlowData>) {
  const nodes = data.nodes.filter(
    (node, index, list) => list.findIndex((other) => other.id === node.id) === index,
  );
  const ids = new Set(nodes.map((node) => node.id));
  const edges = data.edges.filter(
    (edge) => ids.has(edge.from) && ids.has(edge.to) && edge.from !== edge.to,
  );

  const layer = new Map<string, number>(nodes.map((node) => [node.id, 0]));
  for (let pass = 0; pass < nodes.length; pass += 1) {
    let changed = false;
    for (const edge of edges) {
      const from = layer.get(edge.from) ?? 0;
      const to = layer.get(edge.to) ?? 0;
      if (to < from + 1 && from + 1 < nodes.length) {
        layer.set(edge.to, from + 1);
        changed = true;
      }
    }
    if (!changed) break;
  }

  const depth = Math.max(0, ...nodes.map((node) => layer.get(node.id) ?? 0));
  const layers: FlowNode[][] = Array.from({ length: depth + 1 }, () => []);
  for (const node of nodes) layers[layer.get(node.id) ?? 0].push(node);

  const label = ariaLabel ?? data.title ?? `Flow chart of ${nodes.length} steps`;
  const height = TOP + depth * ROW + BOX_HEIGHT + 8;

  if (nodes.length === 0) {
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

  const widest = Math.max(...layers.map((layerNodes) => layerNodes.length));
  const boxWidth = Math.max(
    34,
    Math.min(
      122,
      (WIDTH - MARGIN * 2 - (widest - 1) * BOX_GAP) / Math.max(1, widest),
    ),
  );

  const positions = new Map<string, { x: number; y: number }>();
  layers.forEach((layerNodes, depthIndex) => {
    const total = layerNodes.length * boxWidth + (layerNodes.length - 1) * BOX_GAP;
    const startX = (WIDTH - total) / 2;
    layerNodes.forEach((node, index) => {
      positions.set(node.id, {
        x: startX + index * (boxWidth + BOX_GAP) + boxWidth / 2,
        y: TOP + depthIndex * ROW,
      });
    });
  });

  return (
    <FigureFrame ariaLabel={label} width={WIDTH} height={height} className={className}>
      {edges.map((edge, index) => {
        const from = positions.get(edge.from);
        const to = positions.get(edge.to);
        if (!from || !to) return null;
        const startY = from.y + BOX_HEIGHT;
        const endY = to.y;
        const bus = startY + (endY - startY) / 2;
        return (
          <g key={`${edge.from}-${edge.to}-${index}`}>
            <path
              d={`M${from.x} ${startY}V${bus}H${to.x}V${endY - 6}`}
              fill="none"
              stroke="currentColor"
              strokeOpacity={0.4}
              strokeWidth={1.2}
            />
            <path
              d={`M${to.x - 3.2} ${endY - 7}L${to.x + 3.2} ${endY - 7}L${to.x} ${endY - 1}Z`}
              opacity={0.55}
            />
            {edge.label && Math.abs(from.x - to.x) > 24 ? (
              <text
                x={(from.x + to.x) / 2}
                y={bus - 3}
                textAnchor="middle"
                fontSize={8}
                opacity={0.5}
              >
                {fitText(edge.label, Math.abs(from.x - to.x) - 8, 8)}
              </text>
            ) : null}
          </g>
        );
      })}

      {layers.flat().map((node) => {
        const position = positions.get(node.id);
        if (!position) return null;
        return (
          <g key={node.id}>
            <rect
              x={position.x - boxWidth / 2}
              y={position.y}
              width={boxWidth}
              height={BOX_HEIGHT}
              rx={3}
              fill="none"
              stroke="currentColor"
              strokeOpacity={0.45}
            />
            <text
              x={position.x}
              y={position.y + BOX_HEIGHT / 2 + 3.4}
              textAnchor="middle"
              fontSize={FONT_SIZE}
              opacity={0.82}
            >
              {fitText(node.label, boxWidth - 10, FONT_SIZE)}
            </text>
          </g>
        );
      })}
    </FigureFrame>
  );
}
