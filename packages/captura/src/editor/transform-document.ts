import { mapAnnotationPoints, rectFromPoints } from "@/editor/annotation-geometry";
import type { EditorDocument, Point, Rect, Rotation } from "@/types";

const mapRect = (rect: Rect, mapPoint: (point: Point) => Point) =>
  rectFromPoints(mapPoint({ x: rect.x, y: rect.y }), mapPoint({ x: rect.x + rect.width, y: rect.y + rect.height }));

const mapDocument = (document: EditorDocument, mapPoint: (point: Point) => Point, changes: Partial<EditorDocument>): EditorDocument => ({
  ...document,
  ...changes,
  crop: document.crop && mapRect(document.crop, mapPoint),
  annotations: document.annotations.map((annotation) => mapAnnotationPoints(annotation, mapPoint)),
});

export const rotateDocument = (document: EditorDocument, orientedWidth: number, orientedHeight: number, isClockwise: boolean) => {
  const nextRotation = ((document.rotation + (isClockwise ? 90 : 270)) % 360) as Rotation;
  const mapPoint = isClockwise
    ? (point: Point) => ({ x: orientedHeight - point.y, y: point.x })
    : (point: Point) => ({ x: point.y, y: orientedWidth - point.x });
  return mapDocument(document, mapPoint, { rotation: nextRotation });
};

export const flipDocument = (document: EditorDocument, orientedWidth: number) => {
  const isSideways = document.rotation === 90 || document.rotation === 270;
  const nextRotation = (isSideways ? (document.rotation + 180) % 360 : document.rotation) as Rotation;
  return mapDocument(document, (point) => ({ x: orientedWidth - point.x, y: point.y }), {
    rotation: nextRotation,
    isFlipped: !document.isFlipped,
  });
};
