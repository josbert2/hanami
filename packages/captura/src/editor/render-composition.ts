import {
  BACKGROUND_BLUR_UNIT,
  BROWSER_FRAMES,
  GRADIENT_PRESETS,
  NOISE_MAX_OPACITY,
  SHADOW_BLUR_UNIT,
  SHADOW_OFFSET_UNIT,
  TRAFFIC_LIGHT_COLORS,
  WALLPAPER_PRESETS,
  WATERMARK_INSET_RATIO,
  WATERMARK_WIDTH_RATIO,
} from "@/constants";
import { visibleCrop } from "@/editor/compute-layout";
import { drawAnnotations } from "@/editor/draw-annotations";
import { drawWallpaper } from "@/utils/draw-wallpaper";
import type { EditorAssets, EditorDocument, EditorLayout, Rect } from "@/types";

interface RenderOptions {
  hiddenAnnotationId?: string | null;
  isFlatBackground?: boolean;
}

export const gradientStops = (document: EditorDocument) =>
  document.background.gradientIndex === null ? document.background.gradientColors : GRADIENT_PRESETS[document.background.gradientIndex];

const drawCover = (context: CanvasRenderingContext2D, image: HTMLImageElement, area: Rect) => {
  const coverScale = Math.max(area.width / image.naturalWidth, area.height / image.naturalHeight);
  const drawWidth = image.naturalWidth * coverScale;
  const drawHeight = image.naturalHeight * coverScale;
  context.drawImage(image, area.x + (area.width - drawWidth) / 2, area.y + (area.height - drawHeight) / 2, drawWidth, drawHeight);
};

const drawBackground = (context: CanvasRenderingContext2D, document: EditorDocument, layout: EditorLayout, assets: EditorAssets) => {
  const { background } = document;
  const canvasArea = { x: 0, y: 0, width: layout.canvasWidth, height: layout.canvasHeight };
  if (background.kind === "color") {
    context.fillStyle = background.color;
    context.fillRect(0, 0, layout.canvasWidth, layout.canvasHeight);
  }
  if (background.kind === "gradient") {
    const stops = gradientStops(document);
    const gradient = context.createLinearGradient(0, 0, layout.canvasWidth, layout.canvasHeight);
    stops.forEach((stopColor, stopIndex) => gradient.addColorStop(stops.length > 1 ? stopIndex / (stops.length - 1) : 0, stopColor));
    context.fillStyle = gradient;
    context.fillRect(0, 0, layout.canvasWidth, layout.canvasHeight);
  }
  if (background.kind === "wallpaper") {
    drawWallpaper(context, WALLPAPER_PRESETS[background.wallpaperIndex] ?? WALLPAPER_PRESETS[0], canvasArea);
  }
  if (background.kind === "image" && background.image) {
    const image = assets.images.get(background.image);
    if (image?.complete) {
      context.save();
      const blurPixels = background.blur * layout.unit * layout.scale * BACKGROUND_BLUR_UNIT;
      if (blurPixels > 0) context.filter = `blur(${blurPixels}px)`;
      const bleed = blurPixels * 2;
      drawCover(context, image, { x: -bleed, y: -bleed, width: canvasArea.width + bleed * 2, height: canvasArea.height + bleed * 2 });
      context.restore();
    }
  }
  if (background.kind !== "none" && background.noise > 0) {
    const pattern = context.createPattern(assets.noise, "repeat");
    if (pattern) {
      context.save();
      context.globalAlpha = (background.noise / 100) * NOISE_MAX_OPACITY;
      context.globalCompositeOperation = "overlay";
      context.fillStyle = pattern;
      context.fillRect(0, 0, layout.canvasWidth, layout.canvasHeight);
      context.restore();
    }
  }
};

const drawBrowserBar = (context: CanvasRenderingContext2D, document: EditorDocument, bar: Rect, radius: number) => {
  const frame = BROWSER_FRAMES.find((browserFrame) => browserFrame.id === document.browser.frame);
  if (!frame || frame.id === "none") return;
  context.save();
  context.beginPath();
  context.roundRect(bar.x, bar.y, bar.width, bar.height + 1, [radius, radius, 0, 0]);
  context.fillStyle = frame.bar;
  context.fill();
  const lightRadius = bar.height * 0.14;
  TRAFFIC_LIGHT_COLORS.forEach((lightColor, lightIndex) => {
    context.beginPath();
    context.arc(bar.x + bar.height * 0.55 + lightIndex * lightRadius * 3.2, bar.y + bar.height / 2, lightRadius, 0, Math.PI * 2);
    context.fillStyle = lightColor;
    context.fill();
  });
  const fieldHeight = bar.height * 0.58;
  const fieldWidth = Math.min(bar.width * 0.5, bar.width - bar.height * 4);
  const fieldX = frame.isCentered ? bar.x + (bar.width - fieldWidth) / 2 : bar.x + bar.height * 2.4;
  const fieldY = bar.y + (bar.height - fieldHeight) / 2;
  context.beginPath();
  context.roundRect(fieldX, fieldY, fieldWidth, fieldHeight, fieldHeight / 2);
  context.fillStyle = frame.field;
  context.fill();
  const label = document.browser.url || document.browser.title;
  if (label) {
    context.fillStyle = frame.text;
    context.font = `500 ${fieldHeight * 0.48}px "Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif`;
    context.textBaseline = "middle";
    context.textAlign = frame.isCentered ? "center" : "left";
    const textX = frame.isCentered ? fieldX + fieldWidth / 2 : fieldX + fieldHeight * 0.6;
    context.save();
    context.beginPath();
    context.rect(fieldX, fieldY, fieldWidth, fieldHeight);
    context.clip();
    context.fillText(label, textX, fieldY + fieldHeight / 2);
    context.restore();
  }
  context.restore();
};

const WATERMARK_GRID_SIZE = 3;

const drawWatermark = (context: CanvasRenderingContext2D, document: EditorDocument, layout: EditorLayout, assets: EditorAssets) => {
  const { watermark } = document;
  const image = watermark.image ? assets.images.get(watermark.image) : undefined;
  if (!image?.complete || !image.naturalWidth) return;
  const width = layout.canvasWidth * WATERMARK_WIDTH_RATIO * (watermark.size / 100);
  const height = (width * image.naturalHeight) / image.naturalWidth;
  const inset = Math.min(layout.canvasWidth, layout.canvasHeight) * WATERMARK_INSET_RATIO * watermark.inset;
  const column = watermark.position % WATERMARK_GRID_SIZE;
  const row = Math.floor(watermark.position / WATERMARK_GRID_SIZE);
  const x = column === 0 ? inset : column === 1 ? (layout.canvasWidth - width) / 2 : layout.canvasWidth - width - inset;
  const y = row === 0 ? inset : row === 1 ? (layout.canvasHeight - height) / 2 : layout.canvasHeight - height - inset;
  context.drawImage(image, x, y, width, height);
};

export const renderComposition = (
  context: CanvasRenderingContext2D,
  document: EditorDocument,
  layout: EditorLayout,
  assets: EditorAssets,
  options: RenderOptions = {},
) => {
  const { content, frameBox, browserBar, radius, borderWidth, scale, unit } = layout;
  const crop = visibleCrop(document, assets.oriented.width, assets.oriented.height);
  context.clearRect(0, 0, layout.canvasWidth, layout.canvasHeight);
  if (options.isFlatBackground) {
    context.fillStyle = "#FFFFFF";
    context.fillRect(0, 0, layout.canvasWidth, layout.canvasHeight);
  }
  drawBackground(context, document, layout, assets);

  const outerRadius = radius + borderWidth;
  if (document.shadow.opacity > 0) {
    context.save();
    context.shadowColor = `rgb(0 0 0 / ${document.shadow.opacity / 100})`;
    context.shadowBlur = document.shadow.blur * unit * scale * SHADOW_BLUR_UNIT;
    context.shadowOffsetY = document.shadow.position * unit * scale * SHADOW_OFFSET_UNIT;
    context.beginPath();
    context.roundRect(frameBox.x, frameBox.y, frameBox.width, frameBox.height, outerRadius);
    context.fillStyle = "#000000";
    context.fill();
    context.restore();
  }
  if (borderWidth > 0) {
    context.beginPath();
    context.roundRect(frameBox.x, frameBox.y, frameBox.width, frameBox.height, outerRadius);
    context.fillStyle = document.border.color;
    context.fill();
  }
  if (browserBar) drawBrowserBar(context, document, browserBar, radius);

  context.save();
  context.beginPath();
  context.roundRect(content.x, content.y, content.width, content.height, browserBar ? [0, 0, radius, radius] : radius);
  context.clip();
  context.drawImage(assets.oriented, crop.x, crop.y, crop.width, crop.height, content.x, content.y, content.width, content.height);
  context.translate(content.x - crop.x * scale, content.y - crop.y * scale);
  context.scale(scale, scale);
  drawAnnotations(context, document.annotations, assets, unit, document.spotlightOpacity, options.hiddenAnnotationId ?? null);
  context.restore();

  drawWatermark(context, document, layout, assets);
};
