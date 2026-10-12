import type { Point, Rect } from "@/types";

export type Handle = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

export const HANDLES: Handle[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];

export const HANDLE_CURSORS: Record<Handle, string> = {
  n: "ns-resize",
  s: "ns-resize",
  e: "ew-resize",
  w: "ew-resize",
  ne: "nesw-resize",
  sw: "nesw-resize",
  nw: "nwse-resize",
  se: "nwse-resize",
};

export const normalizeRect = (fromPoint: Point, toPoint: Point): Rect => ({
  x: Math.min(fromPoint.x, toPoint.x),
  y: Math.min(fromPoint.y, toPoint.y),
  width: Math.abs(toPoint.x - fromPoint.x),
  height: Math.abs(toPoint.y - fromPoint.y),
});

export const handlePosition = (handle: Handle, rect: Rect): Point => ({
  x: rect.x + (handle.includes("w") ? 0 : handle.includes("e") ? rect.width : rect.width / 2),
  y: rect.y + (handle.includes("n") ? 0 : handle.includes("s") ? rect.height : rect.height / 2),
});

export const lockAspect = (anchor: Point, point: Point, ratio: number): Point => {
  if (!ratio) return point;
  const height = Math.abs(point.x - anchor.x) / ratio;
  return { x: point.x, y: anchor.y + (point.y >= anchor.y ? height : -height) };
};

export const resizeRect = (startRect: Rect, handle: Handle, point: Point, ratio: number): Rect => {
  const edges = { left: startRect.x, top: startRect.y, right: startRect.x + startRect.width, bottom: startRect.y + startRect.height };
  if (ratio && handle.length === 2) {
    const oppositeCorner = { x: handle.includes("w") ? edges.right : edges.left, y: handle.includes("n") ? edges.bottom : edges.top };
    return normalizeRect(oppositeCorner, lockAspect(oppositeCorner, point, ratio));
  }
  if (handle.includes("w")) edges.left = point.x;
  if (handle.includes("e")) edges.right = point.x;
  if (handle.includes("n")) edges.top = point.y;
  if (handle.includes("s")) edges.bottom = point.y;
  return normalizeRect({ x: edges.left, y: edges.top }, { x: edges.right, y: edges.bottom });
};
