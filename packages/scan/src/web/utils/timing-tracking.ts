import { startTimingTracking } from "~core/notifications/event-tracking";
import { isFramedByAnotherOrigin } from "./is-framed-by-another-origin";

// Tracking slow renders keeps a requestAnimationFrame loop alive for good. Inside the Lens app (WebKitGTK) every
// frame repaints the whole window, so there it only runs while "Renders lentos" is open.
let stopTracking: (() => void) | null = null;

export const startTimingTrackingIfWanted = () => {
  if (!isFramedByAnotherOrigin()) ensureTimingTracking();
};

export const ensureTimingTracking = () => {
  stopTracking ??= startTimingTracking();
};

export const stopTimingTracking = () => {
  stopTracking?.();
  stopTracking = null;
};

export const releaseTimingTrackingWhenFramed = () => {
  if (isFramedByAnotherOrigin()) stopTimingTracking();
};
