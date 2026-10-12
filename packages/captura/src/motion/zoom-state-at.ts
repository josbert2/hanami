import { CURSOR_FOLLOW_SMOOTHING_MS, ZOOM_TRANSITION_MS } from "@/constants";
import { cursorPositionAt } from "@/motion/cursor-position-at";
import type { CursorEvent, Point, ZoomRegion, ZoomState } from "@/types";
import { clamp } from "@/utils/clamp";

const SMOOTHING_SAMPLES = 6;

const easeInOut = (progress: number) => (progress < 0.5 ? 4 * progress ** 3 : 1 - (-2 * progress + 2) ** 3 / 2);

const smoothedCursor = (events: CursorEvent[], timeMs: number): Point | null => {
  const samples = Array.from({ length: SMOOTHING_SAMPLES }, (_, sampleIndex) =>
    cursorPositionAt(events, timeMs - (CURSOR_FOLLOW_SMOOTHING_MS * sampleIndex) / SMOOTHING_SAMPLES),
  ).filter((sample): sample is Point => sample !== null);
  if (!samples.length) return null;
  return {
    x: samples.reduce((total, sample) => total + sample.x, 0) / samples.length,
    y: samples.reduce((total, sample) => total + sample.y, 0) / samples.length,
  };
};

export const zoomTarget = (zoom: ZoomRegion, events: CursorEvent[], timeMs: number, videoWidth: number, videoHeight: number): Point => {
  const followed = zoom.mode === "auto" ? smoothedCursor(events, timeMs) : null;
  return followed ?? { x: zoom.anchor.x * videoWidth, y: zoom.anchor.y * videoHeight };
};

// The zoom is eased in over the start of a region and out over its end; its center keeps the zoomed view inside the frame.
export const zoomStateAt = (zooms: ZoomRegion[], events: CursorEvent[], sourceMs: number, videoWidth: number, videoHeight: number): ZoomState => {
  const fullFrame = { scale: 1, center: { x: videoWidth / 2, y: videoHeight / 2 } };
  const zoom = zooms.find((region) => sourceMs >= region.startMs && sourceMs <= region.endMs);
  if (!zoom) return fullFrame;
  const transition = Math.min(ZOOM_TRANSITION_MS, (zoom.endMs - zoom.startMs) / 2);
  const progress = Math.min((sourceMs - zoom.startMs) / transition, (zoom.endMs - sourceMs) / transition, 1);
  const eased = easeInOut(clamp(progress, 0, 1));
  const scale = 1 + (zoom.scale - 1) * eased;
  const target = zoomTarget(zoom, events, sourceMs, videoWidth, videoHeight);
  const halfWidth = videoWidth / scale / 2;
  const halfHeight = videoHeight / scale / 2;
  const center = {
    x: clamp(fullFrame.center.x + (target.x - fullFrame.center.x) * eased, halfWidth, videoWidth - halfWidth),
    y: clamp(fullFrame.center.y + (target.y - fullFrame.center.y) * eased, halfHeight, videoHeight - halfHeight),
  };
  return { scale, center };
};
