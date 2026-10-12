import { useRef } from "react";
import { EDITOR_HANDLE_PX, MIN_CROP_PX, OVERLAY_DIM_OPACITY } from "@/constants";
import type { EditorLayout, Point, Rect } from "@/types";
import { clamp } from "@/utils/clamp";
import { HANDLE_CURSORS, HANDLES, type Handle, handlePosition, resizeRect } from "@/utils/resize-rect";

interface CropGesture {
  handle: Handle | null;
  origin: Point;
  startRect: Rect;
}

interface CropOverlayProps {
  draft: Rect;
  layout: EditorLayout;
  viewScale: number;
  aspectRatio: number;
  imageWidth: number;
  imageHeight: number;
  onChange: (draft: Rect) => void;
}

export const CropOverlay = ({ draft, layout, viewScale, aspectRatio, imageWidth, imageHeight, onChange }: CropOverlayProps) => {
  const layerRef = useRef<HTMLDivElement>(null);
  const gestureRef = useRef<CropGesture | null>(null);
  const pixelScale = layout.scale * viewScale;

  const toImage = (event: React.PointerEvent): Point => {
    const bounds = layerRef.current?.getBoundingClientRect();
    return {
      x: (event.clientX - (bounds?.left ?? 0) - layout.content.x * viewScale) / pixelScale,
      y: (event.clientY - (bounds?.top ?? 0) - layout.content.y * viewScale) / pixelScale,
    };
  };
  const screenRect = {
    x: layout.content.x * viewScale + draft.x * pixelScale,
    y: layout.content.y * viewScale + draft.y * pixelScale,
    width: draft.width * pixelScale,
    height: draft.height * pixelScale,
  };

  const clampToImage = (rect: Rect): Rect => {
    const x = clamp(rect.x, 0, imageWidth - MIN_CROP_PX);
    const y = clamp(rect.y, 0, imageHeight - MIN_CROP_PX);
    return {
      x,
      y,
      width: clamp(rect.width, MIN_CROP_PX, imageWidth - x),
      height: clamp(rect.height, MIN_CROP_PX, imageHeight - y),
    };
  };

  const begin = (event: React.PointerEvent, handle: Handle | null) => {
    event.stopPropagation();
    layerRef.current?.setPointerCapture(event.pointerId);
    gestureRef.current = { handle, origin: toImage(event), startRect: draft };
  };

  const onPointerMove = (event: React.PointerEvent) => {
    const gesture = gestureRef.current;
    if (!gesture) return;
    const point = toImage(event);
    if (gesture.handle) {
      onChange(clampToImage(resizeRect(gesture.startRect, gesture.handle, point, aspectRatio)));
      return;
    }
    const { startRect } = gesture;
    onChange({
      ...startRect,
      x: clamp(startRect.x + point.x - gesture.origin.x, 0, imageWidth - startRect.width),
      y: clamp(startRect.y + point.y - gesture.origin.y, 0, imageHeight - startRect.height),
    });
  };

  return (
    <div
      ref={layerRef}
      className="absolute inset-0"
      onPointerMove={onPointerMove}
      onPointerUp={() => {
        gestureRef.current = null;
      }}
    >
      <div
        className="absolute cursor-move ring-1 ring-white"
        style={{
          left: screenRect.x,
          top: screenRect.y,
          width: screenRect.width,
          height: screenRect.height,
          boxShadow: `0 0 0 9999px rgb(0 0 0 / ${OVERLAY_DIM_OPACITY + 0.2})`,
          backgroundImage:
            "linear-gradient(to right, transparent calc(33.33% - 0.5px), rgb(255 255 255 / 0.4) calc(33.33% - 0.5px) calc(33.33% + 0.5px), transparent calc(33.33% + 0.5px) calc(66.66% - 0.5px), rgb(255 255 255 / 0.4) calc(66.66% - 0.5px) calc(66.66% + 0.5px), transparent calc(66.66% + 0.5px)), linear-gradient(to bottom, transparent calc(33.33% - 0.5px), rgb(255 255 255 / 0.4) calc(33.33% - 0.5px) calc(33.33% + 0.5px), transparent calc(33.33% + 0.5px) calc(66.66% - 0.5px), rgb(255 255 255 / 0.4) calc(66.66% - 0.5px) calc(66.66% + 0.5px), transparent calc(66.66% + 0.5px))",
        }}
        onPointerDown={(event) => begin(event, null)}
      />
      {HANDLES.map((handle) => {
        const position = handlePosition(handle, screenRect);
        return (
          <div
            key={handle}
            className="absolute rounded-[2px] border border-zinc-900/30 bg-white shadow"
            style={{
              left: position.x - EDITOR_HANDLE_PX / 2,
              top: position.y - EDITOR_HANDLE_PX / 2,
              width: EDITOR_HANDLE_PX,
              height: EDITOR_HANDLE_PX,
              cursor: HANDLE_CURSORS[handle],
            }}
            onPointerDown={(event) => begin(event, handle)}
          />
        );
      })}
      <div
        className="pointer-events-none absolute rounded-small bg-zinc-900/85 px-1.5 py-0.5 text-caption font-medium text-white tabular-nums"
        style={{ left: screenRect.x, top: Math.max(screenRect.y - 22, 4) }}
      >
        {Math.round(draft.width)} × {Math.round(draft.height)}
      </div>
    </div>
  );
};
