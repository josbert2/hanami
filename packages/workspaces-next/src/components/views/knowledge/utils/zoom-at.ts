import { MAX_ZOOM, MIN_ZOOM } from "../knowledge-constants";
import type { CanvasView, Point } from "../knowledge-types";

export const zoomAt = (view: CanvasView, factor: number, point: Point): CanvasView => {
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, view.zoom * factor));
  return { zoom, x: point.x - ((point.x - view.x) * zoom) / view.zoom, y: point.y - ((point.y - view.y) * zoom) / view.zoom };
};
