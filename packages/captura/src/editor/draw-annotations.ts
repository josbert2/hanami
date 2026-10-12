import {
  ARROW_HEAD_BASE_UNITS,
  ARROW_HEAD_STROKE_MULTIPLIER,
  DASH_STROKE_MULTIPLIER,
  MARKER_OPACITY,
  PIXELATE_BLOCK_UNITS,
  TRANSLUCENT_FILL_OPACITY,
} from "@/constants";
import {
  counterLabel,
  counterRadius,
  curveControl,
  lineStrokePixels,
  rectFromPoints,
  sampleCurve,
  textFont,
  textLayout,
} from "@/editor/annotation-geometry";
import type { Annotation, EditorAssets, Point, RegionAnnotation, ShapeAnnotation, TextAnnotation } from "@/types";

const READABLE_LUMINANCE_THRESHOLD = 0.6;

const luminance = (hexColor: string) => {
  const value = Number.parseInt(hexColor.replace("#", "").slice(0, 6), 16);
  const red = (value >> 16) & 255;
  const green = (value >> 8) & 255;
  const blue = value & 255;
  return (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
};

const contrastColor = (hexColor: string) => (luminance(hexColor) > READABLE_LUMINANCE_THRESHOLD ? "#111111" : "#FFFFFF");

const roundedRectPath = (context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) => {
  context.beginPath();
  context.roundRect(x, y, width, height, Math.max(0, Math.min(radius, width / 2, height / 2)));
};

const drawArrowHead = (context: CanvasRenderingContext2D, tip: Point, from: Point, headLength: number) => {
  const angle = Math.atan2(tip.y - from.y, tip.x - from.x);
  const spread = Math.PI / 7;
  context.beginPath();
  context.moveTo(tip.x, tip.y);
  context.lineTo(tip.x - headLength * Math.cos(angle - spread), tip.y - headLength * Math.sin(angle - spread));
  context.lineTo(tip.x - headLength * Math.cos(angle + spread), tip.y - headLength * Math.sin(angle + spread));
  context.closePath();
  context.fill();
};

const drawShape = (context: CanvasRenderingContext2D, annotation: ShapeAnnotation, unit: number) => {
  const strokeWidth = lineStrokePixels(annotation, unit);
  context.strokeStyle = annotation.color;
  context.fillStyle = annotation.color;
  context.lineWidth = strokeWidth;
  context.lineCap = "round";
  context.lineJoin = "round";
  if (annotation.kind === "line" || annotation.kind === "arrow") {
    const headLength = annotation.kind === "arrow" ? strokeWidth * ARROW_HEAD_STROKE_MULTIPLIER + ARROW_HEAD_BASE_UNITS * unit : 0;
    const isCurved = annotation.kind === "arrow" && annotation.arrowType === "curved";
    const path = isCurved ? sampleCurve(annotation.start, curveControl(annotation.start, annotation.end, annotation.control), annotation.end) : [annotation.start, annotation.end];
    const trimmedPath = path.map((point) => ({ ...point }));
    if (headLength) {
      const shorten = (tipIndex: number, neighborIndex: number) => {
        const tip = path[tipIndex];
        const neighbor = path[neighborIndex];
        const length = Math.hypot(tip.x - neighbor.x, tip.y - neighbor.y) || 1;
        const pullBack = Math.min(headLength * 0.7, length);
        trimmedPath[tipIndex] = { x: tip.x - ((tip.x - neighbor.x) / length) * pullBack, y: tip.y - ((tip.y - neighbor.y) / length) * pullBack };
      };
      shorten(path.length - 1, path.length - 2);
      if (annotation.arrowType === "doubleEnded") shorten(0, 1);
    }
    context.beginPath();
    trimmedPath.forEach((point, pointIndex) => (pointIndex ? context.lineTo(point.x, point.y) : context.moveTo(point.x, point.y)));
    context.stroke();
    if (headLength) {
      drawArrowHead(context, path[path.length - 1], path[path.length - 2], headLength);
      if (annotation.arrowType === "doubleEnded") drawArrowHead(context, path[0], path[1], headLength);
    }
    return;
  }
  const rect = rectFromPoints(annotation.start, annotation.end);
  context.beginPath();
  if (annotation.kind === "ellipse") {
    context.ellipse(rect.x + rect.width / 2, rect.y + rect.height / 2, rect.width / 2, rect.height / 2, 0, 0, Math.PI * 2);
  } else {
    context.roundRect(rect.x, rect.y, rect.width, rect.height, strokeWidth / 2);
  }
  if (annotation.fillType !== "noFill") {
    context.globalAlpha = annotation.fillType === "transparent" ? TRANSLUCENT_FILL_OPACITY : 1;
    context.fill();
    context.globalAlpha = 1;
  }
  if (annotation.fillType !== "fill") {
    context.setLineDash(annotation.borderStyle === "dashed" ? [strokeWidth * DASH_STROKE_MULTIPLIER, strokeWidth * DASH_STROKE_MULTIPLIER] : []);
    context.stroke();
    context.setLineDash([]);
  }
};

const drawText = (context: CanvasRenderingContext2D, annotation: TextAnnotation, unit: number) => {
  const layout = textLayout(annotation, unit);
  const { box, padding } = layout;
  const hasBackground = annotation.textStyle === "pill" || annotation.textStyle === "fill";
  if (hasBackground) {
    context.fillStyle = annotation.color;
    roundedRectPath(context, box.x, box.y, box.width, box.height, annotation.textStyle === "pill" ? box.height / 2 : layout.fontSize * 0.2);
    context.fill();
  }
  if (annotation.textStyle === "border") {
    context.strokeStyle = annotation.color;
    context.lineWidth = Math.max(layout.fontSize * 0.08, 1);
    roundedRectPath(context, box.x, box.y, box.width, box.height, layout.fontSize * 0.2);
    context.stroke();
  }
  context.font = textFont(annotation, unit);
  context.textBaseline = "top";
  context.textAlign = annotation.align;
  context.fillStyle = hasBackground ? contrastColor(annotation.color) : annotation.color;
  if (annotation.textStyle === "standard") {
    context.shadowColor = "rgb(0 0 0 / 0.35)";
    context.shadowBlur = layout.fontSize * 0.15;
  }
  const anchorX =
    annotation.align === "left" ? box.x + padding : annotation.align === "right" ? box.x + padding + layout.textWidth : box.x + padding + layout.textWidth / 2;
  layout.lines.forEach((line, lineIndex) => {
    const lineTop = box.y + padding + lineIndex * layout.lineHeight + (layout.lineHeight - layout.fontSize) / 2;
    context.fillText(line, anchorX, lineTop);
  });
  context.shadowColor = "transparent";
  context.shadowBlur = 0;
};

const drawPixelate = (context: CanvasRenderingContext2D, annotation: RegionAnnotation, assets: EditorAssets, unit: number) => {
  const rect = rectFromPoints(annotation.start, annotation.end);
  if (rect.width < 1 || rect.height < 1) return;
  const blockSize = Math.max(annotation.level * PIXELATE_BLOCK_UNITS * unit, 2);
  const smallWidth = Math.max(1, Math.round(rect.width / blockSize));
  const smallHeight = Math.max(1, Math.round(rect.height / blockSize));
  const smallCanvas = document.createElement("canvas");
  smallCanvas.width = smallWidth;
  smallCanvas.height = smallHeight;
  smallCanvas.getContext("2d")?.drawImage(assets.oriented, rect.x, rect.y, rect.width, rect.height, 0, 0, smallWidth, smallHeight);
  const wasSmoothing = context.imageSmoothingEnabled;
  context.imageSmoothingEnabled = false;
  context.drawImage(smallCanvas, rect.x, rect.y, rect.width, rect.height);
  context.imageSmoothingEnabled = wasSmoothing;
};

const drawSpotlights = (context: CanvasRenderingContext2D, spotlights: RegionAnnotation[], opacity: number, visibleArea: { width: number; height: number }) => {
  if (!spotlights.length) return;
  context.beginPath();
  context.rect(-1e5, -1e5, 2e5, 2e5);
  for (const spotlight of spotlights) {
    const rect = rectFromPoints(spotlight.start, spotlight.end);
    context.roundRect(rect.x, rect.y, rect.width, rect.height, Math.min(rect.width, rect.height, visibleArea.width) * 0.04);
  }
  context.fillStyle = `rgb(0 0 0 / ${opacity})`;
  context.fill("evenodd");
};

export const drawAnnotations = (
  context: CanvasRenderingContext2D,
  annotations: Annotation[],
  assets: EditorAssets,
  unit: number,
  spotlightOpacity: number,
  hiddenAnnotationId: string | null,
) => {
  const visibleAnnotations = annotations.filter((annotation) => annotation.id !== hiddenAnnotationId);
  for (const annotation of visibleAnnotations) {
    if (annotation.type === "pixelate") drawPixelate(context, annotation, assets, unit);
  }
  const spotlights = visibleAnnotations.filter((annotation): annotation is RegionAnnotation => annotation.type === "spotlight");
  drawSpotlights(context, spotlights, spotlightOpacity, assets.oriented);
  for (const annotation of visibleAnnotations) {
    context.save();
    switch (annotation.type) {
      case "shape":
        drawShape(context, annotation, unit);
        break;
      case "text":
        drawText(context, annotation, unit);
        break;
      case "counter": {
        const radius = counterRadius(annotation.size, unit);
        context.fillStyle = annotation.color;
        context.shadowColor = "rgb(0 0 0 / 0.3)";
        context.shadowBlur = radius * 0.3;
        context.beginPath();
        context.arc(annotation.position.x, annotation.position.y, radius, 0, Math.PI * 2);
        context.fill();
        context.shadowColor = "transparent";
        context.fillStyle = contrastColor(annotation.color);
        context.font = `700 ${radius * 1.05}px "Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif`;
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.fillText(counterLabel(annotation.value, annotation.counterType), annotation.position.x, annotation.position.y + radius * 0.04);
        break;
      }
      case "draw":
      case "marker": {
        context.strokeStyle = annotation.color;
        context.lineWidth = lineStrokePixels(annotation, unit);
        context.lineCap = annotation.type === "marker" ? "square" : "round";
        context.lineJoin = "round";
        if (annotation.type === "marker") {
          context.globalAlpha = MARKER_OPACITY;
          context.globalCompositeOperation = "multiply";
        }
        context.beginPath();
        annotation.points.forEach((point, pointIndex) => (pointIndex ? context.lineTo(point.x, point.y) : context.moveTo(point.x, point.y)));
        if (annotation.points.length === 1) context.lineTo(annotation.points[0].x + 0.01, annotation.points[0].y);
        context.stroke();
        break;
      }
      case "image": {
        const image = assets.images.get(annotation.source);
        const rect = rectFromPoints(annotation.start, annotation.end);
        if (image?.complete) context.drawImage(image, rect.x, rect.y, rect.width, rect.height);
        break;
      }
      default:
        break;
    }
    context.restore();
  }
};
