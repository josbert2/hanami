import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { EDITOR_HANDLE_PX, EDITOR_STAGE_MARGIN_PX, FONT_FAMILIES, HIT_TOLERANCE_PX, MIN_ANNOTATION_PX, TEXT_LINE_HEIGHT } from "@/constants";
import {
  annotationBounds,
  curveControl,
  hitTestAnnotation,
  rectFromPoints,
  textFontSize,
  textLayout,
  translateAnnotation,
} from "@/editor/annotation-geometry";
import { visibleCrop } from "@/editor/compute-layout";
import { renderComposition } from "@/editor/render-composition";
import type { Annotation, EditorAssets, EditorDocument, EditorLayout, Point, Rect, TextAnnotation, ToolDefaults, ToolId } from "@/types";
import { cn } from "@/utils/cn";
import { HANDLE_CURSORS, HANDLES, type Handle, handlePosition, resizeRect } from "@/utils/resize-rect";

type EndpointHandle = "start" | "end" | "control";

interface StageGesture {
  kind: "create" | "move" | "resize" | "endpoint";
  annotationId: string;
  origin: Point;
  startAnnotation: Annotation;
  handle?: Handle;
  endpoint?: EndpointHandle;
}

interface EditorHistoryActions {
  apply: (document: EditorDocument) => void;
  preview: (document: EditorDocument) => void;
  commit: () => void;
  cancel: () => void;
}

interface EditorStageProps {
  document: EditorDocument;
  layout: EditorLayout;
  assets: EditorAssets;
  assetsVersion: number;
  tool: ToolId;
  toolDefaults: ToolDefaults;
  selectedId: string | null;
  editingTextId: string | null;
  viewScale: number;
  history: EditorHistoryActions;
  overlay?: ReactNode;
  onFitScaleChange: (fitScale: number) => void;
  onSelect: (id: string | null) => void;
  onEditText: (id: string | null) => void;
  onZoomBy: (factor: number) => void;
  onDropImages: (files: File[]) => void;
}

const RECT_LIKE_TYPES = new Set(["pixelate", "spotlight", "image"]);
const ZOOM_WHEEL_FACTOR = 1.1;
const ANGLE_SNAP_RADIANS = Math.PI / 4;

const isRectLike = (annotation: Annotation) =>
  RECT_LIKE_TYPES.has(annotation.type) || (annotation.type === "shape" && (annotation.kind === "rectangle" || annotation.kind === "ellipse"));

const isEndpointShape = (annotation: Annotation) => annotation.type === "shape" && (annotation.kind === "line" || annotation.kind === "arrow");

const constrainPoint = (annotation: Annotation, anchor: Point, point: Point): Point => {
  if (isEndpointShape(annotation)) {
    const angle = Math.round(Math.atan2(point.y - anchor.y, point.x - anchor.x) / ANGLE_SNAP_RADIANS) * ANGLE_SNAP_RADIANS;
    const length = Math.hypot(point.x - anchor.x, point.y - anchor.y);
    return { x: anchor.x + Math.cos(angle) * length, y: anchor.y + Math.sin(angle) * length };
  }
  const side = Math.max(Math.abs(point.x - anchor.x), Math.abs(point.y - anchor.y));
  return { x: anchor.x + Math.sign(point.x - anchor.x || 1) * side, y: anchor.y + Math.sign(point.y - anchor.y || 1) * side };
};

const nextCounterValue = (document: EditorDocument, startValue: number) => {
  const counters = document.annotations.filter((annotation) => annotation.type === "counter");
  return counters.length ? Math.max(...counters.map((counter) => (counter.type === "counter" ? counter.value : 0))) + 1 : startValue;
};

export const createAnnotation = (tool: ToolId, defaults: ToolDefaults, point: Point, document: EditorDocument): Annotation | null => {
  const id = crypto.randomUUID();
  switch (tool) {
    case "shape":
      return {
        id,
        type: "shape",
        kind: defaults.shapeKind,
        start: point,
        end: point,
        control: null,
        color: defaults.shapeColor,
        strokeWidth: defaults.shapeStrokeWidth,
        fillType: defaults.shapeFillType,
        borderStyle: defaults.shapeBorderStyle,
        arrowType: defaults.arrowType,
      };
    case "pixelate":
    case "spotlight":
      return { id, type: tool, start: point, end: point, level: defaults.pixelationLevel };
    case "draw":
      return { id, type: "draw", points: [point], color: defaults.drawColor, strokeWidth: defaults.drawStrokeWidth };
    case "marker":
      return { id, type: "marker", points: [point], color: defaults.markerColor, strokeWidth: defaults.markerStrokeWidth };
    case "text":
      return {
        id,
        type: "text",
        position: point,
        text: "",
        color: defaults.textColor,
        fontStyle: defaults.fontStyle,
        fontSize: defaults.fontSize,
        textStyle: defaults.textStyle,
        align: defaults.textAlign,
      };
    case "counter":
      return {
        id,
        type: "counter",
        position: point,
        value: nextCounterValue(document, defaults.counterStart),
        counterType: defaults.counterType,
        size: defaults.counterSize,
        color: defaults.counterColor,
      };
    default:
      return null;
  }
};

const replaceAnnotation = (document: EditorDocument, annotation: Annotation): EditorDocument => ({
  ...document,
  annotations: document.annotations.map((existing) => (existing.id === annotation.id ? annotation : existing)),
});

const isTooSmall = (annotation: Annotation) => {
  if (annotation.type === "shape" || annotation.type === "pixelate" || annotation.type === "spotlight" || annotation.type === "image") {
    return Math.hypot(annotation.end.x - annotation.start.x, annotation.end.y - annotation.start.y) < MIN_ANNOTATION_PX;
  }
  return false;
};

export const EditorStage = (props: EditorStageProps) => {
  const { document, layout, assets, assetsVersion, tool, selectedId, editingTextId, viewScale } = props;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const gestureRef = useRef<StageGesture | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const crop = visibleCrop(document, assets.oriented.width, assets.oriented.height);
  const { content, scale, unit } = layout;

  useEffect(() => {
    const context = canvasRef.current?.getContext("2d");
    if (context) renderComposition(context, document, layout, assets, { hiddenAnnotationId: editingTextId });
  }, [document, layout, assets, assetsVersion, editingTextId]);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const measure = () => {
      const fitScale = Math.min(
        (stage.clientWidth - EDITOR_STAGE_MARGIN_PX * 2) / layout.canvasWidth,
        (stage.clientHeight - EDITOR_STAGE_MARGIN_PX * 2) / layout.canvasHeight,
        1,
      );
      props.onFitScaleChange(Math.max(fitScale, 0.05));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [layout.canvasWidth, layout.canvasHeight]);

  const toDocument = (clientX: number, clientY: number): Point => {
    const bounds = layerRef.current?.getBoundingClientRect();
    const canvasX = (clientX - (bounds?.left ?? 0)) / viewScale;
    const canvasY = (clientY - (bounds?.top ?? 0)) / viewScale;
    return { x: (canvasX - content.x) / scale + crop.x, y: (canvasY - content.y) / scale + crop.y };
  };
  const toScreen = (point: Point): Point => ({
    x: ((point.x - crop.x) * scale + content.x) * viewScale,
    y: ((point.y - crop.y) * scale + content.y) * viewScale,
  });
  const rectToScreen = (rect: Rect): Rect => {
    const topLeft = toScreen({ x: rect.x, y: rect.y });
    return { ...topLeft, width: rect.width * scale * viewScale, height: rect.height * scale * viewScale };
  };
  const tolerance = HIT_TOLERANCE_PX / (scale * viewScale);
  const selected = document.annotations.find((annotation) => annotation.id === selectedId) ?? null;

  const topmostHit = (point: Point) =>
    [...document.annotations].reverse().find((annotation) => hitTestAnnotation(annotation, point, unit, tolerance)) ?? null;

  const startGesture = (event: React.PointerEvent, gesture: StageGesture) => {
    event.stopPropagation();
    layerRef.current?.setPointerCapture(event.pointerId);
    gestureRef.current = gesture;
  };

  const onPointerDown = (event: React.PointerEvent) => {
    if (event.button !== 0 || editingTextId) return;
    const point = toDocument(event.clientX, event.clientY);
    if (tool === "select") {
      const hit = topmostHit(point);
      props.onSelect(hit?.id ?? null);
      if (hit) startGesture(event, { kind: "move", annotationId: hit.id, origin: point, startAnnotation: hit });
      return;
    }
    if (tool === "text") {
      const hit = topmostHit(point);
      if (hit?.type === "text") {
        props.onSelect(hit.id);
        props.onEditText(hit.id);
        return;
      }
    }
    const annotation = createAnnotation(tool, props.toolDefaults, point, document);
    if (!annotation) return;
    if (annotation.type === "text") {
      const lift = textFontSize(annotation, unit) * TEXT_LINE_HEIGHT * 0.5;
      const placed = { ...annotation, position: { x: point.x, y: point.y - lift } };
      props.history.preview({ ...document, annotations: [...document.annotations, placed] });
      props.onSelect(placed.id);
      props.onEditText(placed.id);
      return;
    }
    if (annotation.type === "counter") {
      props.history.apply({ ...document, annotations: [...document.annotations, annotation] });
      props.onSelect(annotation.id);
      return;
    }
    props.history.preview({ ...document, annotations: [...document.annotations, annotation] });
    props.onSelect(annotation.id);
    startGesture(event, { kind: "create", annotationId: annotation.id, origin: point, startAnnotation: annotation });
  };

  const onPointerMove = (event: React.PointerEvent) => {
    const gesture = gestureRef.current;
    if (!gesture) return;
    const point = toDocument(event.clientX, event.clientY);
    const base = gesture.startAnnotation;
    let next: Annotation = base;
    if (gesture.kind === "move") {
      next = translateAnnotation(base, point.x - gesture.origin.x, point.y - gesture.origin.y);
    }
    if (gesture.kind === "create") {
      if (base.type === "draw" || base.type === "marker") {
        const current = document.annotations.find((annotation) => annotation.id === base.id);
        const points = current && (current.type === "draw" || current.type === "marker") ? current.points : base.points;
        next = { ...base, points: [...points, point] };
      } else if ("start" in base) {
        next = { ...base, end: event.shiftKey ? constrainPoint(base, base.start, point) : point };
      }
    }
    if (gesture.kind === "resize" && "start" in base && gesture.handle) {
      const resized = resizeRect(rectFromPoints(base.start, base.end), gesture.handle, point, 0);
      next = { ...base, start: { x: resized.x, y: resized.y }, end: { x: resized.x + resized.width, y: resized.y + resized.height } };
    }
    if (gesture.kind === "endpoint" && base.type === "shape" && gesture.endpoint) {
      const anchor = gesture.endpoint === "start" ? base.end : base.start;
      const moved = event.shiftKey && gesture.endpoint !== "control" ? constrainPoint(base, anchor, point) : point;
      next = { ...base, [gesture.endpoint]: moved };
    }
    props.history.preview(replaceAnnotation(document, next));
  };

  const onPointerUp = () => {
    const gesture = gestureRef.current;
    gestureRef.current = null;
    if (!gesture) return;
    const finished = document.annotations.find((annotation) => annotation.id === gesture.annotationId);
    if (gesture.kind === "create" && finished && isTooSmall(finished)) {
      props.history.cancel();
      props.onSelect(null);
      return;
    }
    props.history.commit();
  };

  const onWheel = (event: React.WheelEvent) => {
    if (!event.ctrlKey) return;
    props.onZoomBy(event.deltaY < 0 ? ZOOM_WHEEL_FACTOR : 1 / ZOOM_WHEEL_FACTOR);
  };

  const editingText = document.annotations.find((annotation): annotation is TextAnnotation => annotation.id === editingTextId && annotation.type === "text");
  const selectionBox = selected && !editingText ? rectToScreen(annotationBounds(selected, unit)) : null;
  const handleSize = EDITOR_HANDLE_PX;

  const renderHandle = (key: string, point: Point, cursor: string, onDown: (event: React.PointerEvent) => void) => (
    <div
      key={key}
      onPointerDown={onDown}
      className="absolute rounded-full border border-sky-600 bg-white shadow"
      style={{ left: point.x - handleSize / 2, top: point.y - handleSize / 2, width: handleSize, height: handleSize, cursor }}
    />
  );

  const toolCursor = tool === "select" ? "default" : tool === "text" ? "text" : "crosshair";

  return (
    <div
      ref={stageRef}
      className={cn("relative flex-1 overflow-auto bg-[var(--editor-base)]", isDraggingFile && "ring-2 ring-sky-500 ring-inset")}
      onWheel={onWheel}
      onDragOver={(event) => {
        event.preventDefault();
        setIsDraggingFile(true);
      }}
      onDragLeave={() => setIsDraggingFile(false)}
      onDrop={(event) => {
        event.preventDefault();
        setIsDraggingFile(false);
        props.onDropImages([...event.dataTransfer.files].filter((file) => file.type.startsWith("image/")));
      }}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) props.onSelect(null);
      }}
    >
      <div
        className="flex min-h-full min-w-full items-center justify-center"
        style={{ padding: EDITOR_STAGE_MARGIN_PX, width: layout.canvasWidth * viewScale + EDITOR_STAGE_MARGIN_PX * 2 }}
      >
        <div className="relative shrink-0" style={{ width: layout.canvasWidth * viewScale, height: layout.canvasHeight * viewScale }}>
          <div className="checkerboard absolute inset-0 opacity-60" />
          <canvas
            ref={canvasRef}
            width={layout.canvasWidth}
            height={layout.canvasHeight}
            className="absolute inset-0 h-full w-full"
            style={{ imageRendering: viewScale > 1.5 ? "pixelated" : "auto" }}
          />
          <div
            ref={layerRef}
            className="absolute inset-0"
            style={{ cursor: toolCursor }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
          >
            {selectionBox && selected && (
              <>
                <div
                  className="pointer-events-none absolute rounded-[2px] outline-1 outline-sky-500 outline-dashed"
                  style={{ left: selectionBox.x, top: selectionBox.y, width: selectionBox.width, height: selectionBox.height }}
                />
                {isRectLike(selected) &&
                  "start" in selected &&
                  HANDLES.map((handle) =>
                    renderHandle(handle, handlePosition(handle, rectToScreen(rectFromPoints(selected.start, selected.end))), HANDLE_CURSORS[handle], (event) =>
                      startGesture(event, {
                        kind: "resize",
                        annotationId: selected.id,
                        origin: toDocument(event.clientX, event.clientY),
                        startAnnotation: selected,
                        handle,
                      }),
                    ),
                  )}
                {selected.type === "shape" &&
                  isEndpointShape(selected) &&
                  (["start", "end", ...(selected.kind === "arrow" && selected.arrowType === "curved" ? ["control"] : [])] as EndpointHandle[]).map((endpoint) =>
                    renderHandle(
                      endpoint,
                      toScreen(endpoint === "control" ? curveControl(selected.start, selected.end, selected.control) : selected[endpoint]),
                      "move",
                      (event) =>
                        startGesture(event, {
                          kind: "endpoint",
                          annotationId: selected.id,
                          origin: toDocument(event.clientX, event.clientY),
                          startAnnotation: selected,
                          endpoint,
                        }),
                    ),
                  )}
              </>
            )}
            {editingText && (
              <TextEditor
                annotation={editingText}
                screenPosition={toScreen(editingText.position)}
                pixelScale={scale * viewScale}
                unit={unit}
                onChange={(text) => props.history.preview(replaceAnnotation(document, { ...editingText, text }))}
                onFinish={() => {
                  if (editingText.text.trim()) props.history.commit();
                  else props.history.apply({ ...document, annotations: document.annotations.filter((annotation) => annotation.id !== editingText.id) });
                  props.onEditText(null);
                  if (!editingText.text.trim()) props.onSelect(null);
                }}
              />
            )}
          </div>
          {props.overlay}
        </div>
      </div>
    </div>
  );
};

interface TextEditorProps {
  annotation: TextAnnotation;
  screenPosition: Point;
  pixelScale: number;
  unit: number;
  onChange: (text: string) => void;
  onFinish: () => void;
}

const TextEditor = ({ annotation, screenPosition, pixelScale, unit, onChange, onFinish }: TextEditorProps) => {
  const layout = textLayout(annotation, unit);
  const fontSize = layout.fontSize * pixelScale;
  const hasBackground = annotation.textStyle === "pill" || annotation.textStyle === "fill";
  return (
    <textarea
      autoFocus
      value={annotation.text}
      onChange={(event) => onChange(event.target.value)}
      onBlur={onFinish}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Escape") event.currentTarget.blur();
      }}
      onPointerDown={(event) => event.stopPropagation()}
      spellCheck={false}
      placeholder="Escribe aquí"
      className="absolute resize-none overflow-hidden border-0 bg-transparent p-0 outline-1 outline-sky-500 outline-dashed placeholder:text-zinc-400"
      style={{
        left: screenPosition.x,
        top: screenPosition.y,
        padding: layout.padding * pixelScale,
        width: Math.max(layout.box.width * pixelScale, fontSize * 4),
        height: layout.box.height * pixelScale,
        font: `600 ${fontSize}px ${FONT_FAMILIES[annotation.fontStyle]}`,
        lineHeight: TEXT_LINE_HEIGHT,
        textAlign: annotation.align,
        color: hasBackground ? "#FFFFFF" : annotation.color,
        background: hasBackground ? annotation.color : "transparent",
        borderRadius: annotation.textStyle === "pill" ? 999 : 4,
      }}
    />
  );
};
