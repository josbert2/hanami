import { domToWebp } from "modern-screenshot";
import { AGENTATION_CAPTURE_MAX_WIDTH_PX, AGENTATION_CAPTURE_QUALITY } from "~web/constants";

const readPageBackground = () => {
  const bodyBackground = getComputedStyle(document.body).backgroundColor;
  return bodyBackground === "rgba(0, 0, 0, 0)" ? getComputedStyle(document.documentElement).backgroundColor : bodyBackground;
};

export const captureElement = async (element: Element) => {
  const elementWidth = element.getBoundingClientRect().width;
  if (elementWidth === 0) return null;
  try {
    return await domToWebp(element, {
      scale: Math.min(window.devicePixelRatio, AGENTATION_CAPTURE_MAX_WIDTH_PX / elementWidth),
      quality: AGENTATION_CAPTURE_QUALITY,
      backgroundColor: readPageBackground(),
    });
  } catch {
    return null;
  }
};
