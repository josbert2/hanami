import { getCurrentWindow } from "@tauri-apps/api/window";
import { Download, Film, Link2 } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { api } from "@/api";
import { SegmentedControl } from "@/components/segmented-control";
import {
  EDITOR_STAGE_MARGIN_PX,
  GIF_DEFAULT_FRAME_RATE,
  MOTION_EXPORT_STORAGE_KEY,
  MOTION_FRAME_RATES,
  MOTION_RESOLUTIONS,
  TIMELINE_PIXELS_PER_SECOND,
  TOAST_DURATION_MS,
} from "@/constants";
import { computeLayout } from "@/editor/compute-layout";
import { createNoiseCanvas } from "@/editor/create-noise-canvas";
import { EditorTopbar } from "@/editor/editor-topbar";
import { InspectorPanel } from "@/editor/inspector-panel";
import { useEditorHistory } from "@/editor/use-editor-history";
import { drawMotionFrame } from "@/motion/draw-motion-frame";
import { audioClipsFor, ExportCancelledError, renderMotion } from "@/motion/export-motion";
import { MotionTimeline, type TimelineSelection } from "@/motion/motion-timeline";
import { outputDuration, outputToSource, segmentOutputStarts } from "@/motion/timeline-math";
import { zoomStateAt } from "@/motion/zoom-state-at";
import type { CaptureRecord, CursorEvent, EditorDocument, MotionDocument, MotionExportOptions } from "@/types";
import { cn } from "@/utils/cn";
import { readStoredJson } from "@/utils/read-stored-json";
import { writeStoredJson } from "@/utils/write-stored-json";

const currentWindow = getCurrentWindow();

interface MotionWorkspaceProps {
  record: CaptureRecord;
  video: HTMLVideoElement;
  videoUrl: string;
  initialDocument: MotionDocument;
  isNewDocument: boolean;
  cursorEvents: CursorEvent[];
}

interface ExportProgress {
  progress: number;
  controller: AbortController;
}

const DEFAULT_EXPORT_OPTIONS: MotionExportOptions = { format: "mp4", frameRate: 30, resolution: 1080 };

export const MotionWorkspace = ({ record: initialRecord, video, videoUrl, initialDocument, isNewDocument, cursorEvents }: MotionWorkspaceProps) => {
  const history = useEditorHistory<MotionDocument>(initialDocument);
  const motionDocument = history.document;
  // A first visit counts as unsaved: the automatic zooms only reach the file once it's saved.
  const savedDocumentRef = useRef<MotionDocument | null>(isNewDocument ? null : initialDocument);
  const [record, setRecord] = useState(initialRecord);
  const [outputMs, setOutputMs] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [selection, setSelection] = useState<TimelineSelection>(null);
  const [pixelsPerSecond, setPixelsPerSecond] = useState(TIMELINE_PIXELS_PER_SECOND);
  const [isPickingAnchor, setIsPickingAnchor] = useState(false);
  const [viewScale, setViewScale] = useState(1);
  const [assetsVersion, setAssetsVersion] = useState(0);
  const [status, setStatus] = useState<string | null>(null);
  const [exportProgress, setExportProgress] = useState<ExportProgress | null>(null);
  const [isExportDialogOpen, setIsExportDialogOpen] = useState(false);
  const [exportOptions, setExportOptions] = useState<MotionExportOptions>(() => readStoredJson(MOTION_EXPORT_STORAGE_KEY, DEFAULT_EXPORT_OPTIONS));
  const [isCloseDialogOpen, setIsCloseDialogOpen] = useState(false);
  const previewRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const segmentIndexRef = useRef(0);
  const documentRef = useRef(motionDocument);
  documentRef.current = motionDocument;
  const imagesRef = useRef(new Map<string, HTMLImageElement>());

  const videoWidth = video.videoWidth;
  const videoHeight = video.videoHeight;
  const frameCanvas = useMemo(() => {
    const canvas = window.document.createElement("canvas");
    canvas.width = videoWidth;
    canvas.height = videoHeight;
    return canvas;
  }, [videoWidth, videoHeight]);
  const noise = useMemo(createNoiseCanvas, []);
  const assets = useMemo(() => ({ oriented: frameCanvas, images: imagesRef.current, noise }), [frameCanvas, noise]);
  const layout = computeLayout(motionDocument.appearance, videoWidth, videoHeight);
  const durationMs = outputDuration(motionDocument.segments);
  const isDirty = motionDocument !== savedDocumentRef.current;
  const selectedZoom = selection?.kind === "zoom" ? motionDocument.zooms.find((zoom) => zoom.id === selection.id) : undefined;

  useEffect(() => {
    const appearance = motionDocument.appearance;
    for (const source of [appearance.background.image, appearance.watermark.image]) {
      if (!source || imagesRef.current.has(source)) continue;
      const image = new Image();
      image.onload = () => setAssetsVersion((version) => version + 1);
      image.src = source;
      imagesRef.current.set(source, image);
    }
  }, [motionDocument.appearance]);

  useEffect(() => {
    video.muted = motionDocument.isMuted;
  }, [video, motionDocument.isMuted]);

  useEffect(() => {
    if (!status) return;
    const statusTimer = window.setTimeout(() => setStatus(null), TOAST_DURATION_MS);
    return () => window.clearTimeout(statusTimer);
  }, [status]);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const measure = () =>
      setViewScale(
        Math.max(
          Math.min((stage.clientWidth - EDITOR_STAGE_MARGIN_PX * 2) / layout.canvasWidth, (stage.clientHeight - EDITOR_STAGE_MARGIN_PX * 2) / layout.canvasHeight),
          0.05,
        ),
      );
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [layout.canvasWidth, layout.canvasHeight]);

  const drawPreview = () => {
    const canvas = previewRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context || video.readyState < 2) return;
    const current = documentRef.current;
    const currentLayout = computeLayout(current.appearance, videoWidth, videoHeight);
    const sourceMs = video.currentTime * 1000;
    context.setTransform(canvas.width / currentLayout.canvasWidth, 0, 0, canvas.height / currentLayout.canvasHeight, 0, 0);
    drawMotionFrame(context, video, zoomStateAt(current.zooms, cursorEvents, sourceMs, videoWidth, videoHeight), current.appearance, currentLayout, assets);
  };

  const seek = (nextOutputMs: number) => {
    const { sourceMs, segmentIndex } = outputToSource(documentRef.current.segments, nextOutputMs);
    segmentIndexRef.current = segmentIndex;
    video.playbackRate = documentRef.current.segments[segmentIndex]?.speed ?? 1;
    video.currentTime = sourceMs / 1000;
    setOutputMs(nextOutputMs);
  };

  useEffect(() => {
    const onSeeked = () => drawPreview();
    video.addEventListener("seeked", onSeeked);
    video.addEventListener("loadeddata", onSeeked);
    return () => {
      video.removeEventListener("seeked", onSeeked);
      video.removeEventListener("loadeddata", onSeeked);
    };
  });

  useEffect(() => {
    if (!isPlaying) drawPreview();
  }, [motionDocument, viewScale, assetsVersion, isPlaying]);

  useEffect(() => {
    if (!isPlaying) return;
    let frameRequest = 0;
    const tick = () => {
      const segments = documentRef.current.segments;
      const segment = segments[segmentIndexRef.current];
      const sourceMs = video.currentTime * 1000;
      if (!segment) {
        video.pause();
        setIsPlaying(false);
        return;
      }
      if (sourceMs >= segment.sourceEndMs || video.ended) {
        const next = segments[segmentIndexRef.current + 1];
        if (!next) {
          video.pause();
          setIsPlaying(false);
          setOutputMs(outputDuration(segments));
          return;
        }
        segmentIndexRef.current += 1;
        video.currentTime = next.sourceStartMs / 1000;
        video.playbackRate = next.speed;
      } else {
        const starts = segmentOutputStarts(segments);
        setOutputMs(starts[segmentIndexRef.current] + Math.max(0, sourceMs - segment.sourceStartMs) / segment.speed);
      }
      drawPreview();
      frameRequest = requestAnimationFrame(tick);
    };
    frameRequest = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameRequest);
  }, [isPlaying]);

  const togglePlay = () => {
    if (isPlaying) {
      video.pause();
      setIsPlaying(false);
      return;
    }
    if (outputMs >= durationMs - 1) seek(0);
    else seek(outputMs);
    void video.play().then(() => setIsPlaying(true));
  };

  const updateAppearance = (apply: (document: MotionDocument) => void) => (appearance: EditorDocument) => apply({ ...documentRef.current, appearance });

  const runExport = async (options: MotionExportOptions) => {
    video.pause();
    setIsPlaying(false);
    const controller = new AbortController();
    setExportProgress({ progress: 0, controller });
    try {
      return await renderMotion({
        document: motionDocument,
        videoUrl,
        videoWidth,
        videoHeight,
        cursorEvents,
        images: imagesRef.current,
        noise,
        options,
        signal: controller.signal,
        onProgress: (progress) => setExportProgress({ progress, controller }),
      });
    } finally {
      setExportProgress(null);
    }
  };

  const finishVideo = async (rendered: Awaited<ReturnType<typeof renderMotion>>, shouldReplace: boolean) => {
    const stagedPath = await api.motionStageVideo(record.id, rendered.bytes);
    return api.motionFinish({
      id: record.id,
      stagedPath,
      audioClips: audioClipsFor(motionDocument),
      shouldReplace,
      width: rendered.width,
      height: rendered.height,
      durationMs: Math.round(rendered.durationMs),
    });
  };

  const reportFailure = (error: unknown) => {
    if (!(error instanceof ExportCancelledError)) setStatus(`No se pudo exportar: ${String(error)}`);
  };

  const save = async () => {
    try {
      const rendered = await runExport({ ...exportOptions, format: "mp4" });
      const savedRecord = await finishVideo(rendered, true);
      await api.editorSaveDocument(record.id, motionDocument);
      savedDocumentRef.current = motionDocument;
      if (savedRecord) setRecord(savedRecord);
      return true;
    } catch (error) {
      reportFailure(error);
      return false;
    }
  };

  const exportToFile = async () => {
    setIsExportDialogOpen(false);
    writeStoredJson(MOTION_EXPORT_STORAGE_KEY, exportOptions);
    try {
      const rendered = await runExport(exportOptions);
      const didExport =
        exportOptions.format === "gif" ? await api.editorExport(record.id, rendered.bytes, "gif") : Boolean(await finishVideo(rendered, false));
      if (didExport) setStatus("Exportado");
    } catch (error) {
      reportFailure(error);
    }
  };

  const shareRecording = async () => {
    try {
      if (isDirty && !(await save())) return;
      await api.createShare(record.id);
      setStatus("Enlace copiado");
    } catch (error) {
      setStatus(String(error));
    }
  };

  const closeForGood = () => void currentWindow.destroy();

  useEffect(() => {
    const unlisten = currentWindow.onCloseRequested((event) => {
      if (motionDocument === savedDocumentRef.current) return;
      event.preventDefault();
      setIsCloseDialogOpen(true);
    });
    return () => {
      void unlisten.then((stopListening) => stopListening());
    };
  }, [motionDocument]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return;
      const key = event.key.toLowerCase();
      if (key === "z" && !event.shiftKey) history.undo();
      else if ((key === "z" && event.shiftKey) || key === "y") history.redo();
      else if (key === "s") void save();
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const pickAnchor = (event: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isPickingAnchor || !selectedZoom) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const canvasX = (event.clientX - bounds.left) / viewScale;
    const canvasY = (event.clientY - bounds.top) / viewScale;
    const frameX = (canvasX - layout.content.x) / layout.scale;
    const frameY = (canvasY - layout.content.y) / layout.scale;
    const zoom = zoomStateAt(motionDocument.zooms, cursorEvents, video.currentTime * 1000, videoWidth, videoHeight);
    const videoX = zoom.center.x + (frameX - videoWidth / 2) / zoom.scale;
    const videoY = zoom.center.y + (frameY - videoHeight / 2) / zoom.scale;
    history.apply({
      ...motionDocument,
      zooms: motionDocument.zooms.map((region) =>
        region.id === selectedZoom.id ? { ...region, anchor: { x: Math.min(Math.max(videoX / videoWidth, 0), 1), y: Math.min(Math.max(videoY / videoHeight, 0), 1) } } : region,
      ),
    });
    setIsPickingAnchor(false);
  };

  const previewPixelRatio = Math.min(window.devicePixelRatio, 2);

  return (
    <div className="flex h-full flex-col bg-[var(--editor-base)] text-[var(--text-default)]">
      <EditorTopbar
        name={record.name}
        isDirty={isDirty}
        isBusy={exportProgress !== null}
        status={status}
        canUndo={history.canUndo}
        canRedo={history.canRedo}
        isMotion
        exportOptions={[
          { label: "Exportar…", icon: <Download />, action: () => setIsExportDialogOpen(true) },
          {
            label: "Crear enlace para compartir",
            icon: <Link2 />,
            action: () => void shareRecording(),
          },
        ]}
        onUndo={history.undo}
        onRedo={history.redo}
        onDelete={() => void api.remove(record.id)}
        onReveal={() => void api.reveal(record.id)}
        onDone={() => void (isDirty ? save().then((didSave) => didSave && closeForGood()) : closeForGood())}
        onOpenBase={() => void api.openDashboard()}
        onMinimize={() => void currentWindow.minimize()}
        onToggleMaximize={() => void currentWindow.toggleMaximize()}
        onClose={() => void currentWindow.close()}
      />

      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col">
          <div ref={stageRef} className="relative grid min-h-0 flex-1 place-items-center overflow-hidden">
            <div className="relative" style={{ width: layout.canvasWidth * viewScale, height: layout.canvasHeight * viewScale }}>
              <div className="checkerboard absolute inset-0 opacity-60" />
              <canvas
                ref={previewRef}
                width={Math.round(layout.canvasWidth * viewScale * previewPixelRatio)}
                height={Math.round(layout.canvasHeight * viewScale * previewPixelRatio)}
                onClick={pickAnchor}
                className={cn("absolute inset-0 h-full w-full", isPickingAnchor && "cursor-crosshair")}
              />
            </div>
            {isPickingAnchor && (
              <p className="hud absolute top-3 left-1/2 -translate-x-1/2 rounded-full px-3 py-1 text-callout">Haz clic donde quieres que apunte el zoom</p>
            )}
          </div>
          <MotionTimeline
            document={motionDocument}
            sourceDurationMs={video.duration * 1000}
            outputMs={outputMs}
            isPlaying={isPlaying}
            selection={selection}
            pixelsPerSecond={pixelsPerSecond}
            isPickingAnchor={isPickingAnchor}
            onSeek={(nextOutputMs) => {
              video.pause();
              setIsPlaying(false);
              seek(nextOutputMs);
            }}
            onTogglePlay={togglePlay}
            onSelect={(nextSelection) => {
              setSelection(nextSelection);
              setIsPickingAnchor(false);
            }}
            onPixelsPerSecondChange={setPixelsPerSecond}
            onPickAnchor={setIsPickingAnchor}
            onPreview={history.preview}
            onCommit={history.commit}
            onApply={history.apply}
          />
        </div>
        <InspectorPanel
          document={motionDocument.appearance}
          onPreview={updateAppearance(history.preview)}
          onCommit={history.commit}
          onApply={updateAppearance(history.apply)}
        />
      </div>

      {isExportDialogOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40" onClick={() => setIsExportDialogOpen(false)}>
          <div className="animate-pop-in w-[400px] rounded-xxlarge border border-[var(--border-default)] bg-[var(--surface-menu)] p-5 shadow-xl" onClick={(event) => event.stopPropagation()}>
            <h2 className="flex items-center gap-2 text-title3 font-semibold [&>svg]:size-5">
              <Film /> Exportar
            </h2>
            <div className="mt-4 flex flex-col gap-3 text-body">
              <label className="flex items-center justify-between gap-3">
                <span className="text-[var(--text-subtext)]">Formato</span>
                <SegmentedControl
                  className="w-[200px]"
                  options={[
                    { id: "mp4", label: "MP4" },
                    { id: "gif", label: "GIF" },
                  ]}
                  value={exportOptions.format}
                  onChange={(format) => setExportOptions({ ...exportOptions, format, frameRate: format === "gif" ? GIF_DEFAULT_FRAME_RATE : DEFAULT_EXPORT_OPTIONS.frameRate })}
                />
              </label>
              <label className="flex items-center justify-between gap-3">
                <span className="text-[var(--text-subtext)]">Cuadros por segundo</span>
                <select
                  value={exportOptions.frameRate}
                  onChange={(event) => setExportOptions({ ...exportOptions, frameRate: Number(event.target.value) })}
                  className="h-8 w-[200px] rounded-medium bg-[var(--surface-stack)] px-2 outline-none"
                >
                  {MOTION_FRAME_RATES.map((frameRate) => (
                    <option key={frameRate} value={frameRate}>
                      {frameRate} FPS
                    </option>
                  ))}
                </select>
              </label>
              {exportOptions.format === "mp4" && (
                <label className="flex items-center justify-between gap-3">
                  <span className="text-[var(--text-subtext)]">Resolución</span>
                  <SegmentedControl
                    className="w-[200px]"
                    options={MOTION_RESOLUTIONS.map((resolution) => ({ id: String(resolution.id), label: resolution.label }))}
                    value={String(exportOptions.resolution)}
                    onChange={(resolution) => setExportOptions({ ...exportOptions, resolution: Number(resolution) })}
                  />
                </label>
              )}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setIsExportDialogOpen(false)} className="h-8 rounded-medium px-3 text-body hover:bg-[var(--surface-stack)]">
                Cancelar
              </button>
              <button type="button" onClick={() => void exportToFile()} className="h-8 rounded-medium bg-primary px-4 text-body font-semibold text-white hover:bg-primary-hover">
                Guardar archivo…
              </button>
            </div>
          </div>
        </div>
      )}

      {exportProgress && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40">
          <div className="w-[360px] rounded-xxlarge border border-[var(--border-default)] bg-[var(--surface-menu)] p-5 shadow-xl">
            <h2 className="text-title3 font-semibold">Exportando el video</h2>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-[var(--surface-stack)]">
              <div className="h-full rounded-full bg-sky-500 transition-[width]" style={{ width: `${Math.round(exportProgress.progress * 100)}%` }} />
            </div>
            <div className="mt-4 flex items-center justify-between">
              <span className="text-callout text-[var(--text-subtext)] tabular-nums">{Math.round(exportProgress.progress * 100)}%</span>
              <button type="button" onClick={() => exportProgress.controller.abort()} className="h-8 rounded-medium px-3 text-body text-red-500 hover:bg-red-500/10">
                Detener
              </button>
            </div>
          </div>
        </div>
      )}

      {isCloseDialogOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40">
          <div className="animate-pop-in w-[380px] rounded-xxlarge border border-[var(--border-default)] bg-[var(--surface-menu)] p-5 shadow-xl">
            <h2 className="text-title3 font-semibold">¿Guardar los cambios?</h2>
            <p className="mt-1 text-body text-[var(--text-subtext)]">Si no los guardas, se perderán los cambios que hiciste en esta grabación.</p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={closeForGood} className="h-8 rounded-medium px-3 text-body hover:bg-[var(--surface-stack)]">
                No guardar
              </button>
              <button type="button" onClick={() => setIsCloseDialogOpen(false)} className="h-8 rounded-medium bg-[var(--button-secondary)] px-3 text-body hover:bg-[var(--button-secondary-hover)]">
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsCloseDialogOpen(false);
                  void save().then((didSave) => didSave && closeForGood());
                }}
                className="h-8 rounded-medium bg-primary px-4 text-body font-semibold text-white hover:bg-primary-hover"
              >
                Guardar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
