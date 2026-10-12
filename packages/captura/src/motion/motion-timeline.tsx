import { Crosshair, MousePointer2, Pause, Play, Plus, Scissors, Trash2, VolumeX, Volume2, ZoomIn } from "lucide-react";
import { useEffect, useRef } from "react";
import { SegmentedControl } from "@/components/segmented-control";
import {
  MIN_RULER_STEP_PX,
  MIN_SEGMENT_MS,
  MIN_ZOOM_MS,
  NEW_ZOOM_DURATION_MS,
  RULER_HEIGHT_PX,
  RULER_STEP_CANDIDATES_S,
  SEGMENT_SPEEDS,
  TIMELINE_MAX_PIXELS_PER_SECOND,
  TIMELINE_MIN_PIXELS_PER_SECOND,
  TRACK_HEIGHT_PX,
  ZOOM_MAX_SCALE,
  ZOOM_MIN_SCALE,
} from "@/constants";
import { clampedSourceToOutput, outputDuration, outputToSource, segmentOutputDuration, segmentOutputStarts } from "@/motion/timeline-math";
import type { MotionDocument, TimelineSegment, ZoomRegion } from "@/types";
import { clamp } from "@/utils/clamp";
import { cn } from "@/utils/cn";
import { formatDuration } from "@/utils/format-duration";

export type TimelineSelection = { kind: "segment" | "zoom"; id: string } | null;

interface DragState {
  kind: "segment-start" | "segment-end" | "zoom-move" | "zoom-start" | "zoom-end" | "playhead";
  id: string;
  originX: number;
  startDocument: MotionDocument;
}

interface MotionTimelineProps {
  document: MotionDocument;
  sourceDurationMs: number;
  outputMs: number;
  isPlaying: boolean;
  selection: TimelineSelection;
  pixelsPerSecond: number;
  isPickingAnchor: boolean;
  onSeek: (outputMs: number) => void;
  onTogglePlay: () => void;
  onSelect: (selection: TimelineSelection) => void;
  onPixelsPerSecondChange: (pixelsPerSecond: number) => void;
  onPickAnchor: (isPicking: boolean) => void;
  onPreview: (document: MotionDocument) => void;
  onCommit: () => void;
  onApply: (document: MotionDocument) => void;
}


const sourceDeltaFor = (deltaPixels: number, pixelsPerSecond: number, speed: number) => (deltaPixels / pixelsPerSecond) * 1000 * speed;

const speedAtSource = (segments: TimelineSegment[], sourceMs: number) =>
  segments.find((segment) => sourceMs >= segment.sourceStartMs && sourceMs <= segment.sourceEndMs)?.speed ?? 1;

export const MotionTimeline = (props: MotionTimelineProps) => {
  const { document, outputMs, isPlaying, selection, pixelsPerSecond } = props;
  const dragRef = useRef<DragState | null>(null);
  const tracksRef = useRef<HTMLDivElement>(null);
  const durationMs = outputDuration(document.segments);
  const starts = segmentOutputStarts(document.segments);
  const toPixels = (milliseconds: number) => (milliseconds / 1000) * pixelsPerSecond;
  const totalWidth = toPixels(durationMs);
  const rulerStep = RULER_STEP_CANDIDATES_S.find((step) => step * pixelsPerSecond >= MIN_RULER_STEP_PX) ?? 60;

  const selectedSegment = selection?.kind === "segment" ? document.segments.find((segment) => segment.id === selection.id) : undefined;
  const selectedZoom = selection?.kind === "zoom" ? document.zooms.find((zoom) => zoom.id === selection.id) : undefined;

  const outputFromPointer = (clientX: number) => {
    const bounds = tracksRef.current?.getBoundingClientRect();
    const scrollLeft = tracksRef.current?.scrollLeft ?? 0;
    return clamp(((clientX - (bounds?.left ?? 0) + scrollLeft) / pixelsPerSecond) * 1000, 0, durationMs);
  };

  const updateSegment = (base: MotionDocument, id: string, changes: Partial<TimelineSegment>) => ({
    ...base,
    segments: base.segments.map((segment) => (segment.id === id ? { ...segment, ...changes } : segment)),
  });
  const updateZoom = (base: MotionDocument, id: string, changes: Partial<ZoomRegion>) => ({
    ...base,
    zooms: base.zooms.map((zoom) => (zoom.id === id ? { ...zoom, ...changes } : zoom)),
  });

  const beginDrag = (event: React.PointerEvent, kind: DragState["kind"], id: string) => {
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { kind, id, originX: event.clientX, startDocument: document };
  };

  const onDragMove = (event: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    if (drag.kind === "playhead") {
      props.onSeek(outputFromPointer(event.clientX));
      return;
    }
    const base = drag.startDocument;
    const deltaPixels = event.clientX - drag.originX;
    if (drag.kind === "segment-start" || drag.kind === "segment-end") {
      const segmentIndex = base.segments.findIndex((segment) => segment.id === drag.id);
      const segment = base.segments[segmentIndex];
      const previousEnd = base.segments[segmentIndex - 1]?.sourceEndMs ?? 0;
      const nextStart = base.segments[segmentIndex + 1]?.sourceStartMs ?? props.sourceDurationMs;
      const deltaSource = sourceDeltaFor(deltaPixels, pixelsPerSecond, segment.speed);
      props.onPreview(
        drag.kind === "segment-start"
          ? updateSegment(base, drag.id, { sourceStartMs: clamp(segment.sourceStartMs + deltaSource, previousEnd, segment.sourceEndMs - MIN_SEGMENT_MS) })
          : updateSegment(base, drag.id, { sourceEndMs: clamp(segment.sourceEndMs + deltaSource, segment.sourceStartMs + MIN_SEGMENT_MS, nextStart) }),
      );
      return;
    }
    const zooms = [...base.zooms].sort((first, second) => first.startMs - second.startMs);
    const zoomIndex = zooms.findIndex((zoom) => zoom.id === drag.id);
    const zoom = zooms[zoomIndex];
    const previousEnd = zooms[zoomIndex - 1]?.endMs ?? 0;
    const nextStart = zooms[zoomIndex + 1]?.startMs ?? props.sourceDurationMs;
    const deltaSource = sourceDeltaFor(deltaPixels, pixelsPerSecond, speedAtSource(base.segments, zoom.startMs));
    if (drag.kind === "zoom-move") {
      const length = zoom.endMs - zoom.startMs;
      const startMs = clamp(zoom.startMs + deltaSource, previousEnd, nextStart - length);
      props.onPreview(updateZoom(base, drag.id, { startMs, endMs: startMs + length }));
    } else if (drag.kind === "zoom-start") {
      props.onPreview(updateZoom(base, drag.id, { startMs: clamp(zoom.startMs + deltaSource, previousEnd, zoom.endMs - MIN_ZOOM_MS) }));
    } else {
      props.onPreview(updateZoom(base, drag.id, { endMs: clamp(zoom.endMs + deltaSource, zoom.startMs + MIN_ZOOM_MS, nextStart) }));
    }
  };

  const onDragEnd = () => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (drag && drag.kind !== "playhead") props.onCommit();
  };

  const splitAtPlayhead = () => {
    const { sourceMs, segmentIndex } = outputToSource(document.segments, outputMs);
    const segment = document.segments[segmentIndex];
    if (!segment || sourceMs - segment.sourceStartMs < MIN_SEGMENT_MS || segment.sourceEndMs - sourceMs < MIN_SEGMENT_MS) return;
    const pieces = [
      { ...segment, sourceEndMs: sourceMs },
      { ...segment, id: crypto.randomUUID(), sourceStartMs: sourceMs },
    ];
    props.onApply({ ...document, segments: document.segments.flatMap((existing) => (existing.id === segment.id ? pieces : [existing])) });
    props.onSelect({ kind: "segment", id: pieces[1].id });
  };

  const addZoomAtPlayhead = () => {
    const { sourceMs } = outputToSource(document.segments, outputMs);
    const nextStart = document.zooms.filter((zoom) => zoom.startMs > sourceMs).reduce((earliest, zoom) => Math.min(earliest, zoom.startMs), props.sourceDurationMs);
    if (document.zooms.some((zoom) => sourceMs >= zoom.startMs && sourceMs <= zoom.endMs) || nextStart - sourceMs < MIN_ZOOM_MS) return;
    const zoom: ZoomRegion = {
      id: crypto.randomUUID(),
      startMs: sourceMs,
      endMs: Math.min(sourceMs + NEW_ZOOM_DURATION_MS, nextStart),
      scale: 2,
      mode: "auto",
      anchor: { x: 0.5, y: 0.5 },
    };
    props.onApply({ ...document, zooms: [...document.zooms, zoom] });
    props.onSelect({ kind: "zoom", id: zoom.id });
  };

  const removeSelected = () => {
    if (selectedZoom) props.onApply({ ...document, zooms: document.zooms.filter((zoom) => zoom.id !== selectedZoom.id) });
    if (selectedSegment && document.segments.length > 1) {
      props.onApply({ ...document, segments: document.segments.filter((segment) => segment.id !== selectedSegment.id) });
    }
    props.onSelect(null);
  };

  const keyHandlerRef = useRef<(event: KeyboardEvent) => void>(() => undefined);
  keyHandlerRef.current = (event: KeyboardEvent) => {
    const target = event.target;
    if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || event.ctrlKey || event.metaKey) return;
    const key = event.key.toLowerCase();
    if (key === " ") props.onTogglePlay();
    else if (key === "s") splitAtPlayhead();
    else if (key === "z") addZoomAtPlayhead();
    else if (key === "delete" || key === "backspace") removeSelected();
    else return;
    event.preventDefault();
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => keyHandlerRef.current(event);
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <section className="flex h-[236px] shrink-0 flex-col border-t border-[var(--border-default)] bg-[var(--editor-panel)]">
      <div className="flex h-12 shrink-0 items-center gap-2 border-b whitespace-nowrap border-[var(--border-default)] px-3">
        <button
          type="button"
          title={isPlaying ? "Pausar (Espacio)" : "Reproducir (Espacio)"}
          onClick={props.onTogglePlay}
          className="grid size-8 place-items-center rounded-full bg-primary text-white hover:bg-primary-hover [&>svg]:size-4 [&>svg]:fill-current"
        >
          {isPlaying ? <Pause /> : <Play />}
        </button>
        <span className="shrink-0 px-1 text-callout tabular-nums">
          {formatDuration(outputMs)} / {formatDuration(durationMs)}
        </span>
        <button type="button" title="Dividir en el cabezal (S)" onClick={splitAtPlayhead} className="flex h-8 items-center gap-1.5 rounded-medium px-2 text-callout hover:bg-[var(--surface-stack)] [&>svg]:size-4">
          <Scissors /> Dividir
        </button>
        <button type="button" title="Agregar zoom en el cabezal (Z)" onClick={addZoomAtPlayhead} className="flex h-8 items-center gap-1.5 rounded-medium px-2 text-callout hover:bg-[var(--surface-stack)] [&>svg]:size-4">
          <Plus /> Zoom
        </button>
        <button
          type="button"
          title={document.isMuted ? "Activar el audio" : "Silenciar"}
          onClick={() => props.onApply({ ...document, isMuted: !document.isMuted })}
          className="grid size-8 place-items-center rounded-medium hover:bg-[var(--surface-stack)] [&>svg]:size-4"
        >
          {document.isMuted ? <VolumeX /> : <Volume2 />}
        </button>
        <span className="h-5 w-px shrink-0 bg-[var(--border-default)]" />

        <div className="flex min-w-0 flex-1 items-center justify-center gap-2">
          {selectedSegment && (
            <>
              <span className="text-callout text-[var(--text-subtext)]">Velocidad</span>
              <SegmentedControl
                options={SEGMENT_SPEEDS.map((speed) => ({ id: String(speed), label: `${speed}×` }))}
                value={String(selectedSegment.speed)}
                onChange={(speed) => props.onApply(updateSegment(document, selectedSegment.id, { speed: Number(speed) }))}
              />
              {selectedSegment.speed !== 1 && <span className="text-caption text-[var(--text-subtext)]">El audio de este tramo se silencia</span>}
            </>
          )}
          {selectedZoom && (
            <>
              <span className="text-callout text-[var(--text-subtext)]">Zoom</span>
              <input
                type="range"
                min={ZOOM_MIN_SCALE * 100}
                max={ZOOM_MAX_SCALE * 100}
                value={selectedZoom.scale * 100}
                onChange={(event) => props.onPreview(updateZoom(document, selectedZoom.id, { scale: Number(event.target.value) / 100 }))}
                onPointerUp={props.onCommit}
                className="w-24 accent-sky-500"
              />
              <span className="w-11 shrink-0 text-callout tabular-nums">{Math.round(selectedZoom.scale * 100)}%</span>
              <SegmentedControl
                options={[
                  { id: "auto", label: <><MousePointer2 /> Cursor</>, title: "El zoom sigue al cursor" },
                  { id: "manual", label: <><Crosshair /> Fijo</>, title: "El zoom queda en un punto fijo" },
                ]}
                value={selectedZoom.mode}
                onChange={(mode) => props.onApply(updateZoom(document, selectedZoom.id, { mode }))}
              />
              {selectedZoom.mode === "manual" && (
                <button
                  type="button"
                  onClick={() => props.onPickAnchor(!props.isPickingAnchor)}
                  className={cn("h-7 shrink-0 rounded-medium px-2.5 text-callout", props.isPickingAnchor ? "bg-sky-500 text-white" : "bg-[var(--surface-stack)] hover:bg-[var(--button-secondary-hover)]")}
                >
                  {props.isPickingAnchor ? "Haz clic en el video" : "Elegir punto"}
                </button>
              )}
            </>
          )}
          {(selectedSegment || selectedZoom) && (
            <button
              type="button"
              title="Eliminar (Supr)"
              disabled={Boolean(selectedSegment) && document.segments.length < 2}
              onClick={removeSelected}
              className="grid size-8 place-items-center rounded-medium text-[var(--text-subtext)] hover:bg-[var(--surface-stack)] hover:text-red-500 disabled:opacity-35 [&>svg]:size-4"
            >
              <Trash2 />
            </button>
          )}
        </div>

        <label className="flex shrink-0 items-center gap-1.5 text-[var(--text-subtext)] [&>svg]:size-4" title="Acercar la línea de tiempo">
          <ZoomIn />
          <input
            type="range"
            min={TIMELINE_MIN_PIXELS_PER_SECOND}
            max={TIMELINE_MAX_PIXELS_PER_SECOND}
            value={pixelsPerSecond}
            onChange={(event) => props.onPixelsPerSecondChange(Number(event.target.value))}
            className="w-24 accent-sky-500"
          />
        </label>
      </div>

      <div
        ref={tracksRef}
        className="relative flex-1 overflow-x-auto overflow-y-hidden px-0"
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          props.onSeek(outputFromPointer(event.clientX));
          props.onSelect(null);
          beginDrag(event, "playhead", "");
        }}
        onPointerMove={onDragMove}
        onPointerUp={onDragEnd}
      >
        <div className="relative h-full" style={{ width: Math.max(totalWidth, 1) + 24 }}>
          <div className="relative border-b border-[var(--border-default)] text-caption text-[var(--text-subtext)]" style={{ height: RULER_HEIGHT_PX }}>
            {Array.from({ length: Math.floor(durationMs / 1000 / rulerStep) + 1 }, (_, tickIndex) => (
              <span key={tickIndex} className="absolute top-1 border-l border-[var(--border-default)] pl-1 tabular-nums" style={{ left: tickIndex * rulerStep * pixelsPerSecond }}>
                {formatDuration(tickIndex * rulerStep * 1000)}
              </span>
            ))}
          </div>

          <div className="relative mt-2" style={{ height: TRACK_HEIGHT_PX }}>
            {document.segments.map((segment, segmentIndex) => {
              const isSelected = selection?.kind === "segment" && selection.id === segment.id;
              return (
                <div
                  key={segment.id}
                  onPointerDown={(event) => {
                    event.stopPropagation();
                    props.onSelect({ kind: "segment", id: segment.id });
                  }}
                  className={cn(
                    "absolute top-0 flex h-full items-center justify-center overflow-hidden rounded-medium border text-callout font-medium text-white",
                    isSelected ? "border-white bg-sky-500 ring-2 ring-sky-300" : "border-sky-700/40 bg-sky-500/85",
                  )}
                  style={{ left: toPixels(starts[segmentIndex]) + 1, width: Math.max(toPixels(segmentOutputDuration(segment)) - 2, 4) }}
                >
                  {segment.speed !== 1 && `${segment.speed}×`}
                  <span className="absolute inset-y-0 left-0 w-2 cursor-ew-resize bg-white/30" onPointerDown={(event) => beginDrag(event, "segment-start", segment.id)} />
                  <span className="absolute inset-y-0 right-0 w-2 cursor-ew-resize bg-white/30" onPointerDown={(event) => beginDrag(event, "segment-end", segment.id)} />
                </div>
              );
            })}
          </div>

          <div className="relative mt-2" style={{ height: TRACK_HEIGHT_PX }}>
            {document.zooms.map((zoom) => {
              const startPixels = toPixels(clampedSourceToOutput(document.segments, zoom.startMs));
              const endPixels = toPixels(clampedSourceToOutput(document.segments, zoom.endMs));
              if (endPixels - startPixels < 1) return null;
              const isSelected = selection?.kind === "zoom" && selection.id === zoom.id;
              return (
                <div
                  key={zoom.id}
                  onPointerDown={(event) => {
                    props.onSelect({ kind: "zoom", id: zoom.id });
                    beginDrag(event, "zoom-move", zoom.id);
                  }}
                  className={cn(
                    "absolute top-0 flex h-full cursor-grab items-center justify-center overflow-hidden rounded-medium border text-callout font-medium",
                    isSelected ? "border-white bg-violet-500 text-white ring-2 ring-violet-300" : "border-violet-700/40 bg-violet-500/80 text-white",
                  )}
                  style={{ left: startPixels, width: Math.max(endPixels - startPixels, 4) }}
                >
                  {Math.round(zoom.scale * 100)}%
                  <span className="absolute inset-y-0 left-0 w-2 cursor-ew-resize bg-white/30" onPointerDown={(event) => beginDrag(event, "zoom-start", zoom.id)} />
                  <span className="absolute inset-y-0 right-0 w-2 cursor-ew-resize bg-white/30" onPointerDown={(event) => beginDrag(event, "zoom-end", zoom.id)} />
                </div>
              );
            })}
          </div>

          <div className="pointer-events-none absolute top-0 bottom-0 w-px bg-red-500" style={{ left: toPixels(outputMs) }}>
            <span className="absolute -top-0.5 -left-1.5 size-3 rounded-full bg-red-500" />
          </div>
        </div>
      </div>
    </section>
  );
};
