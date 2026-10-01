import { LENS_APP_FRAME_MS } from "~web/constants";
import { isFramedByAnotherOrigin } from "./is-framed-by-another-origin";

// Inside the Lens app (WebKitGTK) every animation frame repaints the whole window, so loops that only follow
// positions or animate small loaders tick on a timer there; everywhere else they keep requestAnimationFrame.
let isFramedCache: boolean | null = null;
const shouldUseTimer = () => (isFramedCache ??= isFramedByAnotherOrigin());

export const requestFrame = (callback: (now: number) => void) =>
  shouldUseTimer()
    ? window.setTimeout(() => callback(performance.now()), LENS_APP_FRAME_MS)
    : window.requestAnimationFrame(callback);

export const cancelFrame = (frameId: number) => {
  if (shouldUseTimer()) window.clearTimeout(frameId);
  else window.cancelAnimationFrame(frameId);
};
