import { EDGE_MIN_RUN_PX, EDGE_RADIUS_PX, NODE_HEIGHT_PX, NODE_WIDTH_PX } from "../knowledge-constants";
import type { NodeBounds, Point } from "../knowledge-types";

export const anchorOf = (node: Point, side: "left" | "right"): Point => ({ x: node.x + (side === "right" ? NODE_WIDTH_PX : 0), y: node.y + NODE_HEIGHT_PX / 2 });

export const edgeMiddleX = (start: Point, end: Point) => start.x + Math.max(EDGE_MIN_RUN_PX, (end.x - start.x) / 2);

// Elbow edge with rounded corners, like React Flow's smoothstep.
export const edgePath = (from: Point, to: Point) => {
  const start = anchorOf(from, "right");
  const end = anchorOf(to, "left");
  const middleX = edgeMiddleX(start, end);
  const radius = Math.min(EDGE_RADIUS_PX, Math.abs(end.y - start.y) / 2);
  if (radius < 1) return `M${start.x} ${start.y} H${end.x}`;
  const down = end.y > start.y ? 1 : -1;
  return `M${start.x} ${start.y} H${middleX - radius} Q${middleX} ${start.y} ${middleX} ${start.y + down * radius} V${end.y - down * radius} Q${middleX} ${end.y} ${middleX + radius} ${end.y} H${end.x}`;
};

export const boundsOf = (nodes: Point[]): NodeBounds => ({
  minX: Math.min(...nodes.map((node) => node.x)),
  minY: Math.min(...nodes.map((node) => node.y)),
  maxX: Math.max(...nodes.map((node) => node.x + NODE_WIDTH_PX)),
  maxY: Math.max(...nodes.map((node) => node.y + NODE_HEIGHT_PX)),
});
