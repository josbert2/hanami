import type { CursorEvent, Point } from "@/types";

export const cursorPositionAt = (events: CursorEvent[], timeMs: number): Point | null => {
  if (!events.length) return null;
  let low = 0;
  let high = events.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (events[middle].timeMs <= timeMs) low = middle;
    else high = middle - 1;
  }
  const before = events[low];
  const after = events[low + 1];
  if (!after || before.timeMs > timeMs) return { x: before.x, y: before.y };
  const progress = (timeMs - before.timeMs) / Math.max(after.timeMs - before.timeMs, 1);
  return { x: before.x + (after.x - before.x) * progress, y: before.y + (after.y - before.y) * progress };
};
