import { AUTO_ZOOM_HOLD_MS, AUTO_ZOOM_LEAD_MS, AUTO_ZOOM_MERGE_GAP_MS, AUTO_ZOOM_SCALE } from "@/constants";
import { createDefaultDocument } from "@/editor/create-default-document";
import type { CursorEvent, MotionDocument, ZoomRegion } from "@/types";

// Shotbase's "Create recording zooms automatically": every click gets a zoom that follows the cursor, and clicks close
// together share one.
export const automaticZooms = (events: CursorEvent[], durationMs: number, videoWidth: number, videoHeight: number): ZoomRegion[] => {
  const zooms: ZoomRegion[] = [];
  for (const click of events.filter((event) => event.kind === "down")) {
    const startMs = Math.max(0, click.timeMs - AUTO_ZOOM_LEAD_MS);
    const endMs = Math.min(durationMs, click.timeMs + AUTO_ZOOM_HOLD_MS);
    const previous = zooms.at(-1);
    if (previous && startMs - previous.endMs < AUTO_ZOOM_MERGE_GAP_MS) {
      previous.endMs = endMs;
      continue;
    }
    zooms.push({
      id: crypto.randomUUID(),
      startMs,
      endMs,
      scale: AUTO_ZOOM_SCALE,
      mode: "auto",
      anchor: { x: click.x / videoWidth, y: click.y / videoHeight },
    });
  }
  return zooms;
};

export const createMotionDocument = (durationMs: number, events: CursorEvent[], videoWidth: number, videoHeight: number): MotionDocument => ({
  version: 1,
  kind: "motion",
  segments: [{ id: crypto.randomUUID(), sourceStartMs: 0, sourceEndMs: durationMs, speed: 1 }],
  zooms: automaticZooms(events, durationMs, videoWidth, videoHeight),
  appearance: createDefaultDocument(),
  isMuted: false,
});
