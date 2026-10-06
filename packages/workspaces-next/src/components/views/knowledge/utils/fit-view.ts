import { FIT_LEFT_PX, FIT_LIFT_PX, FIT_MARGIN_X_PX, FIT_MARGIN_Y_PX, MAX_FIT_ZOOM, NODE_HEIGHT_PX, READABLE_ZOOM } from "../knowledge-constants";
import type { CanvasNode, CanvasSize, CanvasView } from "../knowledge-types";
import { boundsOf } from "./node-geometry";

export const fitView = (nodes: CanvasNode[], size: CanvasSize): CanvasView | null => {
  const workspace = nodes.find((node) => node.type === "workspace");
  if (!nodes.length || !workspace) return null;
  const box = boundsOf(nodes);
  const fitZoom = Math.min((size.width - FIT_MARGIN_X_PX) / (box.maxX - box.minX), (size.height - FIT_MARGIN_Y_PX) / (box.maxY - box.minY));
  const zoom = Math.min(MAX_FIT_ZOOM, Math.max(READABLE_ZOOM, fitZoom));
  const contentHeight = (box.maxY - box.minY) * zoom;
  const x = fitZoom >= READABLE_ZOOM ? (size.width - (box.maxX - box.minX) * zoom) / 2 - box.minX * zoom : FIT_LEFT_PX - box.minX * zoom;
  // Too tall to fit readable: start around the workspace card and let the user pan.
  const y = contentHeight <= size.height - FIT_MARGIN_Y_PX ? (size.height - contentHeight) / 2 - box.minY * zoom - FIT_LIFT_PX : size.height / 2 - (workspace.y + NODE_HEIGHT_PX / 2) * zoom;
  return { zoom, x, y };
};
