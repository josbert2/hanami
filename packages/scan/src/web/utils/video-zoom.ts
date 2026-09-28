import {
  VIDEO_ZOOM_HOLD_SECONDS,
  VIDEO_ZOOM_LEAD_SECONDS,
  VIDEO_ZOOM_RAMP_SECONDS,
} from "~web/constants";

export interface VideoZoomPoint {
  seconds: number;
  x: number;
  y: number;
}

export interface VideoZoomState {
  zoom: number;
  focusX: number;
  focusY: number;
}

const clampUnit = (value: number) => Math.min(1, Math.max(0, value));

// Mirrors the ffmpeg expression in packages/lens/screen-recorder.ts so the preview matches the export.
export const readVideoZoomState = (
  seconds: number,
  zoomPoints: Array<VideoZoomPoint>,
  zoomLevel: number,
  fallbackX: number,
  fallbackY: number,
): VideoZoomState => {
  let strength = 0;
  let weightSum = 0;
  let weightedX = 0;
  let weightedY = 0;
  for (const zoomPoint of zoomPoints) {
    const bump =
      clampUnit(
        (seconds - (zoomPoint.seconds - VIDEO_ZOOM_LEAD_SECONDS)) / VIDEO_ZOOM_RAMP_SECONDS,
      ) *
      clampUnit((zoomPoint.seconds + VIDEO_ZOOM_HOLD_SECONDS - seconds) / VIDEO_ZOOM_RAMP_SECONDS);
    strength = Math.max(strength, bump);
    weightSum += bump;
    weightedX += bump * zoomPoint.x;
    weightedY += bump * zoomPoint.y;
  }
  return {
    zoom: 1 + (zoomLevel - 1) * strength,
    focusX: weightSum > 0 ? weightedX / weightSum : fallbackX,
    focusY: weightSum > 0 ? weightedY / weightSum : fallbackY,
  };
};
