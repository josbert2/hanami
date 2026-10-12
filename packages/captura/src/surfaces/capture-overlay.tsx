import { emit } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/api";
import {
  ASPECT_RATIOS,
  CURSOR_HINT_OFFSET_PX,
  MIN_CAPTURE_SIDE_PX,
  MIN_SELECTION_PX,
  OVERLAY_DIM_OPACITY,
  SELECTION_HANDLE_PX,
  SELECTION_TOOLBAR_GAP_PX,
  SELECTION_TOOLBAR_HEIGHT_PX,
} from "@/constants";
import { useSettings } from "@/hooks/use-settings";
import { useTauriEvent } from "@/hooks/use-tauri-event";
import type { CaptureMethod, CaptureMode, FrameInfo, Point, Rect, SessionInfo } from "@/types";
import { clamp } from "@/utils/clamp";
import { cn } from "@/utils/cn";
import { frameUrl } from "@/utils/frame-url";
import { HANDLE_CURSORS, HANDLES, type Handle, handlePosition, lockAspect, normalizeRect, resizeRect } from "@/utils/resize-rect";

interface Gesture {
  kind: "draw" | "move" | "resize";
  handle?: Handle;
  startX: number;
  startY: number;
  startRect: Rect;
}

const monitorIndex = Number(getCurrentWindow().label.split("-")[1]);

export const CaptureOverlay = () => {
  const { settings } = useSettings();
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [method, setMethod] = useState<CaptureMethod>("area");
  const [mode, setMode] = useState<CaptureMode>("screenshot");
  const [selection, setSelection] = useState<Rect | null>(null);
  const [cursor, setCursor] = useState<Point | null>(null);
  const [aspectId, setAspectId] = useState("custom");
  const gestureRef = useRef<Gesture | null>(null);
  const isCapturingRef = useRef(false);

  const frame: FrameInfo | undefined = session?.frames[monitorIndex];
  const pixelRatio = frame ? frame.width / window.innerWidth : window.devicePixelRatio;
  const aspectRatio = ASPECT_RATIOS.find((option) => option.id === aspectId)?.ratio ?? 0;

  useEffect(() => {
    void api.getSession().then((nextSession) => {
      if (!nextSession) return;
      setSession(nextSession);
      setMethod(nextSession.method);
      setMode(nextSession.mode);
      const currentWindow = getCurrentWindow();
      if (!nextSession.isFrozen) void currentWindow.show();
    });
  }, []);

  const windowsOnScreen = useMemo(() => {
    if (!frame || !session) return [];
    return session.windows
      .map((windowInfo) => ({
        ...windowInfo,
        rect: {
          x: (windowInfo.x - frame.x) / pixelRatio,
          y: (windowInfo.y - frame.y) / pixelRatio,
          width: windowInfo.width / pixelRatio,
          height: windowInfo.height / pixelRatio,
        },
      }))
      .filter(({ rect }) => rect.x < window.innerWidth && rect.y < window.innerHeight && rect.x + rect.width > 0 && rect.y + rect.height > 0);
  }, [frame, session, pixelRatio]);

  const hoveredWindow =
    method === "window" && cursor
      ? windowsOnScreen.find(
          ({ rect }) => cursor.x >= rect.x && cursor.x <= rect.x + rect.width && cursor.y >= rect.y && cursor.y <= rect.y + rect.height,
        )
      : undefined;

  const toArea = (rect: Rect) => ({
    monitor: monitorIndex,
    x: Math.round(rect.x * pixelRatio),
    y: Math.round(rect.y * pixelRatio),
    width: Math.round(rect.width * pixelRatio),
    height: Math.round(rect.height * pixelRatio),
  });

  const isRecordMode = mode === "record" && method !== "text";
  const isScrollMode = mode === "screenshot" && method !== "text" && Boolean(settings?.scrollCapture);
  const scrollCapture = (rect: Rect) => captureOnce(() => api.startScrollCapture(toArea(rect), settings?.scrollAuto ?? true));
  const fullScreenRect = () => ({ x: 0, y: 0, width: window.innerWidth, height: window.innerHeight });
  const captureDisplay = () => {
    if (isScrollMode) scrollCapture(fullScreenRect());
    else captureOnce(() => (isRecordMode ? api.startRecording({ kind: "display", monitor: monitorIndex }) : api.captureDisplay(monitorIndex)));
  };
  const captureWindow = (id: number) => {
    const target = windowsOnScreen.find((windowInfo) => windowInfo.id === id);
    if (isScrollMode && target) {
      const left = Math.max(target.rect.x, 0);
      const top = Math.max(target.rect.y, 0);
      scrollCapture({
        x: left,
        y: top,
        width: Math.min(target.rect.x + target.rect.width, window.innerWidth) - left,
        height: Math.min(target.rect.y + target.rect.height, window.innerHeight) - top,
      });
      return;
    }
    captureOnce(() => (isRecordMode ? api.startRecording({ kind: "window", id }) : api.captureWindow(id)));
  };

  const captureOnce = (capture: () => Promise<void>) => {
    if (isCapturingRef.current) return;
    isCapturingRef.current = true;
    void capture();
  };

  const captureSelection = (rect: Rect | null = selection) => {
    if (!rect || rect.width * pixelRatio < MIN_CAPTURE_SIDE_PX || rect.height * pixelRatio < MIN_CAPTURE_SIDE_PX) return;
    if (isScrollMode) scrollCapture(rect);
    else if (isRecordMode) captureOnce(() => api.startRecording({ kind: "area", area: toArea(rect) }));
    else captureOnce(() => (method === "text" ? api.captureText(toArea(rect)) : api.captureArea(toArea(rect))));
  };

  const updateSelection = (rect: Rect | null) => {
    setSelection(rect);
    void emit("selection-changed", Boolean(rect));
  };

  useTauriEvent<CaptureMode>("session-mode", setMode);
  useTauriEvent<CaptureMethod>("session-method", (nextMethod) => {
    setMethod(nextMethod);
    updateSelection(null);
  });
  useTauriEvent<number>("selection-started", (startedOnMonitor) => {
    if (startedOnMonitor !== monitorIndex) setSelection(null);
  });
  useTauriEvent("capture-now", () => {
    if (method === "area" && selection) captureSelection();
    if (method === "display" && cursor) captureDisplay();
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") void api.cancelCapture();
      if (event.key === "Enter") captureSelection();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const pointFromEvent = (event: React.PointerEvent): Point => ({
    x: clamp(event.clientX, 0, window.innerWidth),
    y: clamp(event.clientY, 0, window.innerHeight),
  });

  const onPointerDown = (event: React.PointerEvent) => {
    if (event.button !== 0) return;
    const point = pointFromEvent(event);
    if (method === "window") {
      if (hoveredWindow) captureWindow(hoveredWindow.id);
      return;
    }
    if (method === "display") {
      captureDisplay();
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    gestureRef.current = { kind: "draw", startX: point.x, startY: point.y, startRect: { ...point, width: 0, height: 0 } };
    updateSelection({ ...point, width: 0, height: 0 });
    void emit("selection-started", monitorIndex);
  };

  const startGesture = (event: React.PointerEvent, kind: Gesture["kind"], handle?: Handle) => {
    if (!selection || event.button !== 0) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = pointFromEvent(event);
    gestureRef.current = { kind, handle, startX: point.x, startY: point.y, startRect: selection };
  };

  const onPointerMove = (event: React.PointerEvent) => {
    const point = pointFromEvent(event);
    setCursor(point);
    const gesture = gestureRef.current;
    if (!gesture) return;
    if (gesture.kind === "draw") {
      const anchor = { x: gesture.startX, y: gesture.startY };
      setSelection(normalizeRect(anchor, method === "area" ? lockAspect(anchor, point, aspectRatio) : point));
    }
    if (gesture.kind === "move") {
      const { startRect } = gesture;
      setSelection({
        ...startRect,
        x: clamp(startRect.x + point.x - gesture.startX, 0, window.innerWidth - startRect.width),
        y: clamp(startRect.y + point.y - gesture.startY, 0, window.innerHeight - startRect.height),
      });
    }
    if (gesture.kind === "resize") setSelection(resizeRect(gesture.startRect, gesture.handle ?? "se", point, aspectRatio));
  };

  const onPointerUp = () => {
    const gesture = gestureRef.current;
    gestureRef.current = null;
    if (!gesture || gesture.kind !== "draw" || !selection) return;
    if (selection.width < MIN_SELECTION_PX || selection.height < MIN_SELECTION_PX) {
      updateSelection(null);
      return;
    }
    const shouldCaptureOnRelease = isRecordMode ? settings?.startRecordingOnMouseRelease : settings?.captureOnMouseRelease;
    if (method === "text" || shouldCaptureOnRelease) captureSelection(selection);
  };

  const setSelectionSize = (dimension: "width" | "height", physicalValue: number) => {
    if (!selection || !Number.isFinite(physicalValue) || physicalValue <= 0) return;
    const logicalValue = physicalValue / pixelRatio;
    const nextSelection = { ...selection, [dimension]: logicalValue };
    if (aspectRatio) {
      if (dimension === "width") nextSelection.height = logicalValue / aspectRatio;
      else nextSelection.width = logicalValue * aspectRatio;
    }
    nextSelection.width = Math.min(nextSelection.width, window.innerWidth - nextSelection.x);
    nextSelection.height = Math.min(nextSelection.height, window.innerHeight - nextSelection.y);
    setSelection(nextSelection);
  };

  const chooseAspect = (nextAspectId: string) => {
    setAspectId(nextAspectId);
    const ratio = ASPECT_RATIOS.find((option) => option.id === nextAspectId)?.ratio ?? 0;
    if (selection && ratio) setSelection({ ...selection, height: Math.min(selection.width / ratio, window.innerHeight - selection.y) });
  };

  const highlight: Rect | null =
    method === "window" ? (hoveredWindow?.rect ?? null) : method === "display" ? (cursor ? { x: 0, y: 0, width: window.innerWidth, height: window.innerHeight } : null) : selection;
  const isDrawing = gestureRef.current?.kind === "draw";
  const hint =
    method === "window"
      ? windowsOnScreen.length
        ? `Haz clic en una ventana para ${isRecordMode ? "grabarla" : "capturarla"}`
        : "No se encontraron ventanas"
      : method === "display"
        ? `Haz clic para ${isRecordMode ? "grabar" : "capturar"} esta pantalla`
        : method === "text"
          ? "Arrastra para seleccionar el texto"
          : isRecordMode
            ? "Arrastra para elegir el área a grabar"
            : isScrollMode
              ? "Arrastra sobre lo que quieres desplazar"
              : "Arrastra para dibujar un área";
  const toolbarTop =
    selection && selection.y + selection.height + SELECTION_TOOLBAR_GAP_PX + SELECTION_TOOLBAR_HEIGHT_PX > window.innerHeight
      ? selection.y - SELECTION_TOOLBAR_GAP_PX - SELECTION_TOOLBAR_HEIGHT_PX
      : (selection?.y ?? 0) + (selection?.height ?? 0) + SELECTION_TOOLBAR_GAP_PX;

  return (
    <div
      className={cn("relative h-full w-full overflow-hidden", method === "area" || method === "text" ? "cursor-crosshair" : "cursor-default")}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerLeave={() => !gestureRef.current && setCursor(null)}
    >
      {session?.isFrozen && (
        <img
          src={frameUrl(monitorIndex)}
          alt=""
          draggable={false}
          onLoad={() => void getCurrentWindow().show()}
          className="pointer-events-none absolute inset-0 h-full w-full"
        />
      )}

      {highlight ? (
        <div
          className={cn(
            "pointer-events-none absolute",
            method === "window" || method === "display" ? "rounded-[6px] bg-sky-400/15 ring-2 ring-sky-400" : "ring-1 ring-white/90",
          )}
          style={{
            left: highlight.x,
            top: highlight.y,
            width: highlight.width,
            height: highlight.height,
            boxShadow: `0 0 0 9999px rgb(0 0 0 / ${OVERLAY_DIM_OPACITY})`,
          }}
        />
      ) : (
        <div className="pointer-events-none absolute inset-0" style={{ background: `rgb(0 0 0 / ${OVERLAY_DIM_OPACITY})` }} />
      )}

      {hoveredWindow && (
        <div
          className="pointer-events-none absolute max-w-[420px] truncate rounded-medium bg-zinc-900/90 px-2 py-1 text-callout font-medium text-white"
          style={{ left: Math.max(hoveredWindow.rect.x + 8, 8), top: Math.max(hoveredWindow.rect.y + 8, 8) }}
        >
          {hoveredWindow.app || hoveredWindow.title}
          {hoveredWindow.app && <span className="font-normal text-zinc-400"> · {hoveredWindow.title}</span>}
        </div>
      )}

      {selection && method !== "window" && method !== "display" && (
        <>
          <div
            className="absolute cursor-move"
            style={{ left: selection.x, top: selection.y, width: selection.width, height: selection.height }}
            onPointerDown={(event) => startGesture(event, "move")}
            onDoubleClick={() => captureSelection()}
          />
          {!isDrawing &&
            HANDLES.map((handle) => {
              const position = handlePosition(handle, selection);
              return (
                <div
                  key={handle}
                  className="absolute rounded-full border border-zinc-900/30 bg-white shadow"
                  style={{
                    left: position.x - SELECTION_HANDLE_PX / 2,
                    top: position.y - SELECTION_HANDLE_PX / 2,
                    width: SELECTION_HANDLE_PX,
                    height: SELECTION_HANDLE_PX,
                    cursor: HANDLE_CURSORS[handle],
                  }}
                  onPointerDown={(event) => startGesture(event, "resize", handle)}
                />
              );
            })}
          <div
            className="pointer-events-none absolute rounded-small bg-zinc-900/85 px-1.5 py-0.5 text-caption font-medium text-white tabular-nums"
            style={{ left: selection.x, top: Math.max(selection.y - 22, 4) }}
          >
            {Math.round(selection.width * pixelRatio)} × {Math.round(selection.height * pixelRatio)}
          </div>
          {!isDrawing && method === "area" && (
            <div
              className="hud animate-pop-in absolute flex items-center gap-1.5 rounded-xlarge px-1.5 text-callout"
              style={{ left: clamp(selection.x, 8, window.innerWidth - 330), top: toolbarTop, height: SELECTION_TOOLBAR_HEIGHT_PX }}
              onPointerDown={(event) => event.stopPropagation()}
            >
              <select
                value={aspectId}
                onChange={(event) => chooseAspect(event.target.value)}
                className="h-7 rounded-medium bg-white/8 px-1.5 outline-none"
                title="Proporción"
              >
                {ASPECT_RATIOS.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
              {(["width", "height"] as const).map((dimension) => (
                <input
                  key={dimension}
                  type="number"
                  min={MIN_CAPTURE_SIDE_PX}
                  value={Math.round(selection[dimension] * pixelRatio)}
                  onChange={(event) => setSelectionSize(dimension, Number(event.target.value))}
                  className="h-7 w-[68px] rounded-medium bg-white/8 px-1.5 tabular-nums outline-none"
                  title={dimension === "width" ? "Ancho" : "Alto"}
                />
              ))}
              <button
                type="button"
                onClick={() => captureSelection()}
                className={cn(
                  "h-7 rounded-medium px-3 font-semibold text-white",
                  isRecordMode ? "bg-red-500 hover:bg-red-400" : "bg-primary hover:bg-primary-hover",
                )}
              >
                {isRecordMode ? "Grabar" : "Capturar"}
              </button>
            </div>
          )}
        </>
      )}

      {cursor && !selection && (
        <div
          className="pointer-events-none absolute rounded-full bg-zinc-900/85 px-2.5 py-1 text-callout whitespace-nowrap text-white"
          style={{ left: cursor.x + CURSOR_HINT_OFFSET_PX, top: cursor.y + CURSOR_HINT_OFFSET_PX }}
        >
          {hint} <span className="text-zinc-400">· Esc para salir</span>
        </div>
      )}
    </div>
  );
};
