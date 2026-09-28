import { domToWebp } from "modern-screenshot";
import {
  AGENTATION_CAPTURE_MAX_PIXELS,
  AGENTATION_CAPTURE_MAX_WIDTH_PX,
  AGENTATION_CAPTURE_MIN_SCALE,
  AGENTATION_CAPTURE_QUALITY,
} from "~web/constants";

export const readPageBackground = () => {
  const bodyBackground = getComputedStyle(document.body).backgroundColor;
  return bodyBackground === "rgba(0, 0, 0, 0)" ? getComputedStyle(document.documentElement).backgroundColor : bodyBackground;
};

export const captureElement = async (element: Element) => {
  const { width: elementWidth, height: elementHeight } = element.getBoundingClientRect();
  if (elementWidth === 0 || elementHeight === 0) return null;
  const captureScale = Math.min(
    Math.max(window.devicePixelRatio, AGENTATION_CAPTURE_MIN_SCALE),
    AGENTATION_CAPTURE_MAX_WIDTH_PX / elementWidth,
    Math.sqrt(AGENTATION_CAPTURE_MAX_PIXELS / (elementWidth * elementHeight)),
  );
  try {
    return await domToWebp(element, {
      scale: captureScale,
      quality: AGENTATION_CAPTURE_QUALITY,
      backgroundColor: readPageBackground(),
    });
  } catch {
    return null;
  }
};
