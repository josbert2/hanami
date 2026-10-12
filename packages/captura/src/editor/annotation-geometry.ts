import {
  COUNTER_RADIUS_UNIT,
  FONT_FAMILIES,
  MARKER_WIDTH_MULTIPLIER,
  MIN_UNIT,
  STROKE_WIDTH_UNITS,
  TEXT_LINE_HEIGHT,
  TEXT_PADDING_EM,
  TEXT_SIZE_UNIT,
  UNIT_REFERENCE_PX,
} from "@/constants";
import type { Annotation, Point, Rect, StrokeWidth, TextAnnotation } from "@/types";

const measureContext = document.createElement("canvas").getContext("2d");

export const documentUnit = (contentWidth: number, contentHeight: number) =>
  Math.max(Math.max(contentWidth, contentHeight) / UNIT_REFERENCE_PX, MIN_UNIT);

export const strokePixels = (strokeWidth: StrokeWidth, unit: number) => STROKE_WIDTH_UNITS[strokeWidth] * unit;

export const rectFromPoints = (fromPoint: Point, toPoint: Point): Rect => ({
  x: Math.min(fromPoint.x, toPoint.x),
  y: Math.min(fromPoint.y, toPoint.y),
  width: Math.abs(toPoint.x - fromPoint.x),
  height: Math.abs(toPoint.y - fromPoint.y),
});

export const expandRect = (rect: Rect, amount: number): Rect => ({
  x: rect.x - amount,
  y: rect.y - amount,
  width: rect.width + amount * 2,
  height: rect.height + amount * 2,
});

export const isPointInRect = (point: Point, rect: Rect) =>
  point.x >= rect.x && point.x <= rect.x + rect.width && point.y >= rect.y && point.y <= rect.y + rect.height;

export const textFontSize = (annotation: TextAnnotation, unit: number) => annotation.fontSize * unit * TEXT_SIZE_UNIT;

export const textFont = (annotation: TextAnnotation, unit: number) => {
  const fontWeight = annotation.fontStyle === "mono" || annotation.fontStyle === "scribbled" ? 500 : 650;
  return `${fontWeight} ${textFontSize(annotation, unit)}px ${FONT_FAMILIES[annotation.fontStyle]}`;
};

export const textLayout = (annotation: TextAnnotation, unit: number) => {
  const fontSize = textFontSize(annotation, unit);
  const lines = (annotation.text || " ").split("\n");
  let widestLine = fontSize * 0.5;
  if (measureContext) {
    measureContext.font = textFont(annotation, unit);
    for (const line of lines) widestLine = Math.max(widestLine, measureContext.measureText(line).width);
  }
  const padding = annotation.textStyle === "standard" ? 0 : fontSize * TEXT_PADDING_EM;
  const lineHeight = fontSize * TEXT_LINE_HEIGHT;
  return {
    fontSize,
    lines,
    lineHeight,
    padding,
    textWidth: widestLine,
    box: { x: annotation.position.x, y: annotation.position.y, width: widestLine + padding * 2, height: lines.length * lineHeight + padding * 2 },
  };
};

export const counterRadius = (size: number, unit: number) => size * unit * COUNTER_RADIUS_UNIT;

export const counterLabel = (value: number, counterType: "numbers" | "letters") => {
  if (counterType === "numbers") return String(value);
  let label = "";
  let remaining = Math.max(value, 1);
  while (remaining > 0) {
    const letterIndex = (remaining - 1) % 26;
    label = String.fromCharCode(65 + letterIndex) + label;
    remaining = Math.floor((remaining - 1) / 26);
  }
  return label;
};

export const lineStrokePixels = (annotation: Annotation, unit: number) => {
  if (annotation.type === "shape" || annotation.type === "draw") return strokePixels(annotation.strokeWidth, unit);
  if (annotation.type === "marker") return strokePixels(annotation.strokeWidth, unit) * MARKER_WIDTH_MULTIPLIER;
  return 0;
};

export const curveControl = (start: Point, end: Point, control: Point | null): Point =>
  control ?? { x: (start.x + end.x) / 2 - (end.y - start.y) * 0.25, y: (start.y + end.y) / 2 + (end.x - start.x) * 0.25 };

export const annotationBounds = (annotation: Annotation, unit: number): Rect => {
  switch (annotation.type) {
    case "shape": {
      const points = [annotation.start, annotation.end];
      if (annotation.kind === "arrow" && annotation.arrowType === "curved") points.push(curveControl(annotation.start, annotation.end, annotation.control));
      return expandRect(boundsOfPoints(points), lineStrokePixels(annotation, unit) / 2);
    }
    case "text":
      return textLayout(annotation, unit).box;
    case "counter": {
      const radius = counterRadius(annotation.size, unit);
      return { x: annotation.position.x - radius, y: annotation.position.y - radius, width: radius * 2, height: radius * 2 };
    }
    case "draw":
    case "marker":
      return expandRect(boundsOfPoints(annotation.points), lineStrokePixels(annotation, unit) / 2);
    default:
      return rectFromPoints(annotation.start, annotation.end);
  }
};

export const boundsOfPoints = (points: Point[]): Rect => {
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  return { x: left, y: top, width: Math.max(...xs) - left, height: Math.max(...ys) - top };
};

const distanceToSegment = (point: Point, fromPoint: Point, toPoint: Point) => {
  const deltaX = toPoint.x - fromPoint.x;
  const deltaY = toPoint.y - fromPoint.y;
  const lengthSquared = deltaX * deltaX + deltaY * deltaY;
  const progress = lengthSquared ? Math.max(0, Math.min(1, ((point.x - fromPoint.x) * deltaX + (point.y - fromPoint.y) * deltaY) / lengthSquared)) : 0;
  return Math.hypot(point.x - (fromPoint.x + progress * deltaX), point.y - (fromPoint.y + progress * deltaY));
};

const CURVE_SAMPLES = 24;

export const sampleCurve = (start: Point, control: Point, end: Point) =>
  Array.from({ length: CURVE_SAMPLES + 1 }, (_, sampleIndex) => {
    const progress = sampleIndex / CURVE_SAMPLES;
    const inverse = 1 - progress;
    return {
      x: inverse * inverse * start.x + 2 * inverse * progress * control.x + progress * progress * end.x,
      y: inverse * inverse * start.y + 2 * inverse * progress * control.y + progress * progress * end.y,
    };
  });

const distanceToPolyline = (point: Point, points: Point[]) => {
  if (points.length === 1) return Math.hypot(point.x - points[0].x, point.y - points[0].y);
  let closest = Infinity;
  for (let pointIndex = 1; pointIndex < points.length; pointIndex++) {
    closest = Math.min(closest, distanceToSegment(point, points[pointIndex - 1], points[pointIndex]));
  }
  return closest;
};

export const hitTestAnnotation = (annotation: Annotation, point: Point, unit: number, tolerance: number) => {
  const halfStroke = lineStrokePixels(annotation, unit) / 2;
  if (annotation.type === "shape") {
    if (annotation.kind === "line" || annotation.kind === "arrow") {
      const path =
        annotation.kind === "arrow" && annotation.arrowType === "curved"
          ? sampleCurve(annotation.start, curveControl(annotation.start, annotation.end, annotation.control), annotation.end)
          : [annotation.start, annotation.end];
      return distanceToPolyline(point, path) <= halfStroke + tolerance;
    }
    const rect = rectFromPoints(annotation.start, annotation.end);
    if (annotation.fillType !== "noFill") return isPointInRect(point, expandRect(rect, tolerance));
    const isNearOuter = isPointInRect(point, expandRect(rect, halfStroke + tolerance));
    const isInsideInner = isPointInRect(point, expandRect(rect, -(halfStroke + tolerance)));
    return isNearOuter && !isInsideInner;
  }
  if (annotation.type === "draw" || annotation.type === "marker") return distanceToPolyline(point, annotation.points) <= halfStroke + tolerance;
  return isPointInRect(point, expandRect(annotationBounds(annotation, unit), tolerance));
};

export const mapAnnotationPoints = (annotation: Annotation, mapPoint: (point: Point) => Point): Annotation => {
  switch (annotation.type) {
    case "shape":
      return {
        ...annotation,
        start: mapPoint(annotation.start),
        end: mapPoint(annotation.end),
        control: annotation.control && mapPoint(annotation.control),
      };
    case "text":
    case "counter":
      return { ...annotation, position: mapPoint(annotation.position) };
    case "draw":
    case "marker":
      return { ...annotation, points: annotation.points.map(mapPoint) };
    default:
      return { ...annotation, start: mapPoint(annotation.start), end: mapPoint(annotation.end) };
  }
};

export const translateAnnotation = (annotation: Annotation, deltaX: number, deltaY: number) =>
  mapAnnotationPoints(annotation, (point) => ({ x: point.x + deltaX, y: point.y + deltaY }));
