import { MINIMAP_PADDING_PX, NODE_HEIGHT_PX, NODE_WIDTH_PX } from "../knowledge-constants";
import type { CanvasNode, CanvasSize, CanvasView } from "../knowledge-types";
import { boundsOf } from "./node-geometry";

// The minimap: every card scaled into the box, and a frame for the part of the canvas on screen.
export const minimapLayout = (nodes: CanvasNode[], view: CanvasView, canvas: CanvasSize, minimap: CanvasSize) => {
  if (!nodes.length || !minimap.width || !minimap.height) return null;
  const box = boundsOf(nodes);
  const scale = Math.min(minimap.width / (box.maxX - box.minX + MINIMAP_PADDING_PX * 2), minimap.height / (box.maxY - box.minY + MINIMAP_PADDING_PX * 2));
  const originX = box.minX - MINIMAP_PADDING_PX;
  const originY = box.minY - MINIMAP_PADDING_PX;
  const toMap = (x: number, y: number) => ({ left: (x - originX) * scale, top: (y - originY) * scale });
  const raw = toMap(-view.x / view.zoom, -view.y / view.zoom);
  const viewWidth = Math.min(minimap.width, (canvas.width / view.zoom) * scale);
  const viewHeight = Math.min(minimap.height, (canvas.height / view.zoom) * scale);
  return {
    scale,
    originX,
    originY,
    cards: nodes.map((node) => ({ id: node.id, type: node.type, ...toMap(node.x, node.y), width: NODE_WIDTH_PX * scale, height: NODE_HEIGHT_PX * scale })),
    frame: {
      left: Math.max(0, Math.min(minimap.width - viewWidth, raw.left)),
      top: Math.max(0, Math.min(minimap.height - viewHeight, raw.top)),
      width: viewWidth,
      height: viewHeight,
    },
  };
};
