import { BORDER_THICKNESS_UNIT, BROWSER_BAR_UNITS, BROWSER_RADIUS_UNITS, FRAME_PRESETS, PADDING_SIDE_RATIO } from "@/constants";
import { documentUnit } from "@/editor/annotation-geometry";
import type { EditorDocument, EditorLayout, Rect } from "@/types";

export const visibleCrop = (document: EditorDocument, orientedWidth: number, orientedHeight: number): Rect =>
  document.crop ?? { x: 0, y: 0, width: orientedWidth, height: orientedHeight };

export const computeLayout = (document: EditorDocument, orientedWidth: number, orientedHeight: number): EditorLayout => {
  const crop = visibleCrop(document, orientedWidth, orientedHeight);
  const unit = documentUnit(crop.width, crop.height);
  const hasBrowser = document.browser.frame !== "none";
  const barHeight = hasBrowser ? BROWSER_BAR_UNITS * unit * (document.browser.size / 100) : 0;
  const borderWidth = document.border.thickness * unit * BORDER_THICKNESS_UNIT;
  const radius = hasBrowser ? BROWSER_RADIUS_UNITS * unit : document.border.radius * unit;
  const padding = document.background.kind === "none" ? 0 : document.padding * PADDING_SIDE_RATIO * Math.min(crop.width, crop.height);
  const frameWidth = crop.width + borderWidth * 2;
  const frameHeight = crop.height + barHeight + borderWidth * 2;
  const preset = FRAME_PRESETS.find((framePreset) => framePreset.id === document.framePresetId);
  const canvasWidth = preset ? preset.width : Math.round(frameWidth + padding * 2);
  const canvasHeight = preset ? preset.height : Math.round(frameHeight + padding * 2);
  const scale = preset ? Math.min(canvasWidth / (frameWidth + padding * 2), canvasHeight / (frameHeight + padding * 2)) : 1;
  const frameBox = {
    x: (canvasWidth - frameWidth * scale) / 2,
    y: (canvasHeight - frameHeight * scale) / 2,
    width: frameWidth * scale,
    height: frameHeight * scale,
  };
  const content = {
    x: frameBox.x + borderWidth * scale,
    y: frameBox.y + (borderWidth + barHeight) * scale,
    width: crop.width * scale,
    height: crop.height * scale,
  };
  return {
    canvasWidth,
    canvasHeight,
    scale,
    unit,
    content,
    browserBar: hasBrowser ? { x: content.x, y: frameBox.y + borderWidth * scale, width: content.width, height: barHeight * scale } : null,
    frameBox,
    radius: radius * scale,
    borderWidth: borderWidth * scale,
  };
};
