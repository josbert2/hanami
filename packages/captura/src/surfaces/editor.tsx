import { getCurrentWindow } from "@tauri-apps/api/window";
import { Copy, Download, FlipHorizontal2, Link2, RotateCcw, RotateCw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/api";
import { SegmentedControl } from "@/components/segmented-control";
import {
  ASPECT_RATIOS,
  DEFAULT_TOOL_DEFAULTS,
  EDITOR_MAX_ZOOM,
  EDITOR_MIN_ZOOM,
  EDITOR_ZOOM_STEP,
  IMAGE_ANNOTATION_WIDTH_RATIO,
  JPEG_QUALITY,
  MIN_CROP_PX,
  PASTE_OFFSET_UNITS,
  TOAST_DURATION_MS,
  TOOL_DEFAULTS_STORAGE_KEY,
} from "@/constants";
import { translateAnnotation } from "@/editor/annotation-geometry";
import { buildOrientedCanvas } from "@/editor/build-oriented-canvas";
import { computeLayout, visibleCrop } from "@/editor/compute-layout";
import { createDefaultDocument } from "@/editor/create-default-document";
import { createNoiseCanvas } from "@/editor/create-noise-canvas";
import { CropOverlay } from "@/editor/crop-overlay";
import { EditorStage } from "@/editor/editor-stage";
import { EditorToolbar, TOOLS, ToolOptions } from "@/editor/editor-toolbar";
import { EditorTopbar } from "@/editor/editor-topbar";
import { InspectorPanel } from "@/editor/inspector-panel";
import { renderComposition } from "@/editor/render-composition";
import { flipDocument, rotateDocument } from "@/editor/transform-document";
import { useEditorHistory } from "@/editor/use-editor-history";
import { createMotionDocument } from "@/motion/create-motion-document";
import { MotionWorkspace } from "@/motion/motion-workspace";
import type { Annotation, CaptureRecord, CursorEvent, EditorDocument, EditorPayload, MotionDocument, Rect, ToolDefaults, ToolId } from "@/types";
import { clamp } from "@/utils/clamp";
import { originalUrl } from "@/utils/original-url";
import { pickImageFile } from "@/utils/pick-image-file";
import { readFileAsDataUrl } from "@/utils/read-file-as-data-url";
import { readStoredJson } from "@/utils/read-stored-json";
import { writeStoredJson } from "@/utils/write-stored-json";

const currentWindow = getCurrentWindow();
const captureId = currentWindow.label.slice("editor-".length);

interface LoadedCapture {
  record: CaptureRecord;
  image: HTMLImageElement;
  initialDocument: EditorDocument;
}

interface LoadedRecording {
  record: CaptureRecord;
  video: HTMLVideoElement;
  videoUrl: string;
  initialDocument: MotionDocument;
  isNewDocument: boolean;
  cursorEvents: CursorEvent[];
}

const loadImage = (source: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("No se pudo cargar la imagen"));
    image.src = source;
  });

const cropViewDocument = (editorDocument: EditorDocument): EditorDocument => ({
  ...createDefaultDocument(),
  rotation: editorDocument.rotation,
  isFlipped: editorDocument.isFlipped,
  annotations: editorDocument.annotations,
  spotlightOpacity: editorDocument.spotlightOpacity,
});

const toolContext = (tool: ToolId, selected: Annotation | null): ToolId | "image" | null => {
  if (tool !== "select") return tool;
  if (!selected) return null;
  return selected.type === "shape" ? "shape" : selected.type;
};

const isTypingTarget = (target: EventTarget | null) => target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;

const loadVideo = (source: string) =>
  new Promise<HTMLVideoElement>((resolve, reject) => {
    const video = document.createElement("video");
    video.crossOrigin = "anonymous";
    video.preload = "auto";
    video.playsInline = true;
    video.onloadedmetadata = () => resolve(video);
    video.onerror = () => reject(new Error("No se pudo cargar la grabación"));
    video.src = source;
  });

const isMotionDocument = (document: EditorPayload["document"]): document is MotionDocument => Boolean(document && "kind" in document);

export const Editor = () => {
  const [loaded, setLoaded] = useState<LoadedCapture | null>(null);
  const [loadedRecording, setLoadedRecording] = useState<LoadedRecording | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    void currentWindow.show().then(() => currentWindow.setFocus());
    api
      .editorLoad(captureId)
      .then(async (payload) => {
        const source = originalUrl(captureId);
        if (payload.record.kind === "recording") {
          const video = await loadVideo(source);
          const cursorEvents = payload.cursorEvents ?? [];
          const savedDocument = isMotionDocument(payload.document) ? payload.document : null;
          setLoadedRecording({
            record: payload.record,
            video,
            videoUrl: source,
            cursorEvents,
            isNewDocument: !savedDocument,
            initialDocument: savedDocument ?? createMotionDocument(video.duration * 1000, cursorEvents, video.videoWidth, video.videoHeight),
          });
          return;
        }
        const image = await loadImage(source);
        const savedDocument = isMotionDocument(payload.document) ? null : payload.document;
        setLoaded({ record: payload.record, image, initialDocument: { ...createDefaultDocument(), ...savedDocument } });
      })
      .catch((error: unknown) => setLoadError(String(error)));
  }, []);

  if (loadedRecording) return <MotionWorkspace {...loadedRecording} />;
  if (!loaded) {
    return (
      <div className="grid h-full place-items-center bg-[var(--editor-base)] text-[var(--text-subtext)]">{loadError ?? "Abriendo la captura…"}</div>
    );
  }
  return <EditorWorkspace {...loaded} />;
};

const EditorWorkspace = ({ record: initialRecord, image, initialDocument }: LoadedCapture) => {
  const history = useEditorHistory(initialDocument);
  const editorDocument = history.document;
  const savedDocumentRef = useRef(initialDocument);
  const [record, setRecord] = useState(initialRecord);
  const [tool, setTool] = useState<ToolId>("select");
  const [toolDefaults, setToolDefaults] = useState<ToolDefaults>(() => readStoredJson<ToolDefaults>(TOOL_DEFAULTS_STORAGE_KEY, { ...DEFAULT_TOOL_DEFAULTS }));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [cropDraft, setCropDraft] = useState<Rect | null>(null);
  const [cropAspectId, setCropAspectId] = useState("custom");
  const [zoom, setZoom] = useState<number | null>(null);
  const [fitScale, setFitScale] = useState(1);
  const [assetsVersion, setAssetsVersion] = useState(0);
  const [isBusy, setIsBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [isCloseDialogOpen, setIsCloseDialogOpen] = useState(false);
  const imagesRef = useRef(new Map<string, HTMLImageElement>());
  const clipboardRef = useRef<Annotation | null>(null);

  const oriented = useMemo(() => buildOrientedCanvas(image, editorDocument.rotation, editorDocument.isFlipped), [image, editorDocument.rotation, editorDocument.isFlipped]);
  const noise = useMemo(createNoiseCanvas, []);
  const assets = useMemo(() => ({ oriented, images: imagesRef.current, noise }), [oriented, noise]);

  const isCropping = cropDraft !== null;
  const viewDocument = isCropping ? cropViewDocument(editorDocument) : editorDocument;
  const layout = computeLayout(viewDocument, oriented.width, oriented.height);
  const viewScale = zoom ?? fitScale;
  const isDirty = editorDocument !== savedDocumentRef.current;
  const selected = editorDocument.annotations.find((annotation) => annotation.id === selectedId) ?? null;
  const cropAspectRatio = ASPECT_RATIOS.find((option) => option.id === cropAspectId)?.ratio ?? 0;

  useEffect(() => {
    const sources = [
      ...editorDocument.annotations.flatMap((annotation) => (annotation.type === "image" ? [annotation.source] : [])),
      editorDocument.background.image,
      editorDocument.watermark.image,
    ].filter((source): source is string => Boolean(source));
    for (const source of sources) {
      if (imagesRef.current.has(source)) continue;
      const assetImage = new Image();
      assetImage.onload = () => setAssetsVersion((version) => version + 1);
      assetImage.src = source;
      imagesRef.current.set(source, assetImage);
    }
  }, [editorDocument]);

  useEffect(() => {
    if (!status) return;
    const statusTimer = window.setTimeout(() => setStatus(null), TOAST_DURATION_MS);
    return () => window.clearTimeout(statusTimer);
  }, [status]);

  const renderFinal = async (format: "png" | "jpg") => {
    const finalLayout = computeLayout(editorDocument, oriented.width, oriented.height);
    const canvas = document.createElement("canvas");
    canvas.width = finalLayout.canvasWidth;
    canvas.height = finalLayout.canvasHeight;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("No se pudo preparar la imagen");
    renderComposition(context, editorDocument, finalLayout, assets, { isFlatBackground: format === "jpg" });
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, format === "jpg" ? "image/jpeg" : "image/png", JPEG_QUALITY));
    if (!blob) throw new Error("No se pudo generar la imagen");
    return { bytes: new Uint8Array(await blob.arrayBuffer()), width: canvas.width, height: canvas.height };
  };

  const save = async () => {
    setIsBusy(true);
    try {
      const rendered = await renderFinal("png");
      const savedRecord = await api.editorSave(captureId, rendered.bytes, rendered.width, rendered.height);
      await api.editorSaveDocument(captureId, editorDocument);
      savedDocumentRef.current = editorDocument;
      setRecord(savedRecord);
      return true;
    } catch (error) {
      setStatus(`No se pudo guardar: ${String(error)}`);
      return false;
    } finally {
      setIsBusy(false);
    }
  };

  const closeForGood = () => void currentWindow.destroy();

  const exportImage = (format: "png" | "jpg") =>
    void renderFinal(format)
      .then((rendered) => api.editorExport(captureId, rendered.bytes, format))
      .then((didExport) => didExport && setStatus("Exportada"));
  const shareImage = async () => {
    try {
      if (isDirty && !(await save())) return;
      await api.createShare(captureId);
      setStatus("Enlace copiado");
    } catch (error) {
      setStatus(String(error));
    }
  };
  const copyImage = () => void renderFinal("png").then((rendered) => api.editorCopy(rendered.bytes)).then(() => setStatus("Copiada al portapapeles"));

  useEffect(() => {
    const unlisten = currentWindow.onCloseRequested((event) => {
      if (editorDocument === savedDocumentRef.current) return;
      event.preventDefault();
      setIsCloseDialogOpen(true);
    });
    return () => {
      void unlisten.then((stopListening) => stopListening());
    };
  }, [editorDocument]);

  const finish = async () => {
    if (isDirty && !(await save())) return;
    closeForGood();
  };

  const updateToolDefaults = (changes: Partial<ToolDefaults>) => {
    const nextDefaults = { ...toolDefaults, ...changes };
    setToolDefaults(nextDefaults);
    writeStoredJson(TOOL_DEFAULTS_STORAGE_KEY, nextDefaults);
  };

  const changeOption = (defaultsChanges: Partial<ToolDefaults>, annotationChanges: Record<string, unknown>) => {
    updateToolDefaults(defaultsChanges);
    if (!selected || !Object.keys(annotationChanges).length) return;
    const changed = { ...selected, ...annotationChanges } as Annotation;
    history.apply({ ...editorDocument, annotations: editorDocument.annotations.map((annotation) => (annotation.id === changed.id ? changed : annotation)) });
  };

  const removeSelected = () => {
    if (!selectedId) return;
    history.apply({ ...editorDocument, annotations: editorDocument.annotations.filter((annotation) => annotation.id !== selectedId) });
    setSelectedId(null);
  };

  const addAnnotations = (annotations: Annotation[]) => {
    if (!annotations.length) return;
    history.apply({ ...editorDocument, annotations: [...editorDocument.annotations, ...annotations] });
    setSelectedId(annotations.at(-1)?.id ?? null);
    setTool("select");
  };

  const imageAnnotation = async (source: string): Promise<Annotation> => {
    const loadedImage = await loadImage(source);
    const crop = visibleCrop(editorDocument, oriented.width, oriented.height);
    const width = crop.width * IMAGE_ANNOTATION_WIDTH_RATIO;
    const height = (width * loadedImage.naturalHeight) / Math.max(loadedImage.naturalWidth, 1);
    const start = { x: crop.x + (crop.width - width) / 2, y: crop.y + (crop.height - height) / 2 };
    return { id: crypto.randomUUID(), type: "image", start, end: { x: start.x + width, y: start.y + height }, source };
  };

  const importImages = async (sources: string[]) => addAnnotations(await Promise.all(sources.map(imageAnnotation)));

  const pasteAnnotation = (annotation: Annotation) => {
    const offset = PASTE_OFFSET_UNITS * layout.unit;
    const pasted = { ...translateAnnotation(annotation, offset, offset), id: crypto.randomUUID() };
    clipboardRef.current = pasted;
    addAnnotations([pasted]);
  };

  const setZoomClamped = (nextZoom: number) => setZoom(clamp(nextZoom, EDITOR_MIN_ZOOM, EDITOR_MAX_ZOOM));

  const startCrop = () => {
    setSelectedId(null);
    setEditingTextId(null);
    setCropDraft(editorDocument.crop ?? { x: 0, y: 0, width: oriented.width, height: oriented.height });
  };
  const applyCrop = () => {
    if (!cropDraft) return;
    const isFullImage = cropDraft.x <= 0 && cropDraft.y <= 0 && cropDraft.width >= oriented.width && cropDraft.height >= oriented.height;
    const roundedCrop = {
      x: Math.round(cropDraft.x),
      y: Math.round(cropDraft.y),
      width: Math.max(Math.round(cropDraft.width), MIN_CROP_PX),
      height: Math.max(Math.round(cropDraft.height), MIN_CROP_PX),
    };
    history.apply({ ...editorDocument, crop: isFullImage ? null : roundedCrop });
    setCropDraft(null);
  };
  const transformInCrop = (transformed: EditorDocument) => {
    history.apply(transformed);
    const isSideways = transformed.rotation !== editorDocument.rotation && (transformed.rotation - editorDocument.rotation) % 180 !== 0;
    const nextWidth = isSideways ? oriented.height : oriented.width;
    const nextHeight = isSideways ? oriented.width : oriented.height;
    setCropDraft(transformed.crop ?? { x: 0, y: 0, width: nextWidth, height: nextHeight });
  };

  const keyHandlerRef = useRef<(event: KeyboardEvent) => void>(() => undefined);
  keyHandlerRef.current = (event: KeyboardEvent) => {
    if (isTypingTarget(event.target) || isCloseDialogOpen) return;
    const isCommand = event.ctrlKey || event.metaKey;
    const key = event.key.toLowerCase();
    if (isCommand) {
      if (key === "z" && !event.shiftKey) history.undo();
      else if ((key === "z" && event.shiftKey) || key === "y") history.redo();
      else if (key === "s") void save();
      else if (key === "c" && event.shiftKey) copyImage();
      else if (key === "c" && selected) clipboardRef.current = selected;
      else if (key === "v" && clipboardRef.current) pasteAnnotation(clipboardRef.current);
      else if (key === "d" && selected) pasteAnnotation(selected);
      else if (key === "0") setZoom(null);
      else if (key === "1") setZoom(1);
      else if (key === "=" || key === "+") setZoomClamped(viewScale * EDITOR_ZOOM_STEP);
      else if (key === "-") setZoomClamped(viewScale / EDITOR_ZOOM_STEP);
      else return;
      event.preventDefault();
      return;
    }
    if (isCropping) {
      if (key === "escape") setCropDraft(null);
      if (key === "enter") applyCrop();
      return;
    }
    if ((key === "delete" || key === "backspace") && selected) {
      removeSelected();
      return;
    }
    if (key === "escape") {
      if (selectedId) setSelectedId(null);
      else setTool("select");
      return;
    }
    if (selected && key.startsWith("arrow")) {
      const step = event.shiftKey ? 10 : 1;
      const deltaX = key === "arrowleft" ? -step : key === "arrowright" ? step : 0;
      const deltaY = key === "arrowup" ? -step : key === "arrowdown" ? step : 0;
      history.apply({ ...editorDocument, annotations: editorDocument.annotations.map((annotation) => (annotation.id === selected.id ? translateAnnotation(annotation, deltaX, deltaY) : annotation)) });
      event.preventDefault();
      return;
    }
    if (key === "a" || key === "l") {
      updateToolDefaults({ shapeKind: key === "a" ? "arrow" : "line" });
      setTool("shape");
      return;
    }
    const shortcutTool = TOOLS.find((toolItem) => toolItem.key.toLowerCase() === key);
    if (shortcutTool) {
      setTool(shortcutTool.id);
      if (shortcutTool.id !== "select") setSelectedId(null);
    }
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => keyHandlerRef.current(event);
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const context = toolContext(tool, selected);

  return (
    <div className="flex h-full flex-col bg-[var(--editor-base)] text-[var(--text-default)]">
      <EditorTopbar
        name={record.name}
        isDirty={isDirty}
        isBusy={isBusy}
        status={status}
        canUndo={history.canUndo}
        canRedo={history.canRedo}
        isCropping={isCropping}
        onUndo={history.undo}
        onRedo={history.redo}
        onCrop={() => (isCropping ? setCropDraft(null) : startCrop())}
        onDelete={() => void api.remove(captureId)}
        onReveal={() => void api.reveal(captureId)}
        isMotion={false}
        exportOptions={[
          { label: "Guardar como PNG…", icon: <Download />, action: () => exportImage("png") },
          { label: "Guardar como JPEG…", icon: <Download />, action: () => exportImage("jpg") },
          { label: "Copiar al portapapeles", icon: <Copy />, action: copyImage },
          { label: "Crear enlace para compartir", icon: <Link2 />, action: () => void shareImage() },
        ]}
        onDone={() => void finish()}
        onOpenBase={() => void api.openDashboard()}
        onMinimize={() => void currentWindow.minimize()}
        onToggleMaximize={() => void currentWindow.toggleMaximize()}
        onClose={() => void currentWindow.close()}
      />

      <div className="flex min-h-0 flex-1">
        <div className="relative flex min-w-0 flex-1 flex-col">
          <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex flex-col-reverse items-center gap-2 px-4">
            <div className="pointer-events-auto">
              {isCropping ? (
                <div className="flex items-center gap-2 rounded-xlarge border border-[var(--border-default)] bg-[var(--editor-panel)] p-1 pl-2 shadow-sm">
                  <SegmentedControl
                    options={ASPECT_RATIOS.map((option) => ({ id: option.id, label: option.label }))}
                    value={cropAspectId}
                    onChange={setCropAspectId}
                  />
                  {cropDraft &&
                    (["width", "height"] as const).map((dimension) => (
                      <input
                        key={dimension}
                        type="number"
                        min={MIN_CROP_PX}
                        title={dimension === "width" ? "Ancho" : "Alto"}
                        value={Math.round(cropDraft[dimension])}
                        onChange={(event) => {
                          const value = Number(event.target.value);
                          if (value < MIN_CROP_PX) return;
                          const limit = dimension === "width" ? oriented.width - cropDraft.x : oriented.height - cropDraft.y;
                          setCropDraft({ ...cropDraft, [dimension]: Math.min(value, limit) });
                        }}
                        className="h-7 w-[72px] rounded-medium bg-[var(--surface-stack)] px-1.5 text-callout tabular-nums outline-none"
                      />
                    ))}
                  <button type="button" title="Girar a la izquierda" onClick={() => transformInCrop(rotateDocument(editorDocument, oriented.width, oriented.height, false))} className="grid size-8 place-items-center rounded-medium hover:bg-[var(--surface-stack)] [&>svg]:size-4">
                    <RotateCcw />
                  </button>
                  <button type="button" title="Girar a la derecha" onClick={() => transformInCrop(rotateDocument(editorDocument, oriented.width, oriented.height, true))} className="grid size-8 place-items-center rounded-medium hover:bg-[var(--surface-stack)] [&>svg]:size-4">
                    <RotateCw />
                  </button>
                  <button type="button" title="Voltear horizontalmente" onClick={() => transformInCrop(flipDocument(editorDocument, oriented.width))} className="grid size-8 place-items-center rounded-medium hover:bg-[var(--surface-stack)] [&>svg]:size-4">
                    <FlipHorizontal2 />
                  </button>
                  <button type="button" onClick={() => setCropDraft({ x: 0, y: 0, width: oriented.width, height: oriented.height })} className="h-8 rounded-medium px-2.5 text-callout hover:bg-[var(--surface-stack)]">
                    Restablecer
                  </button>
                  <button type="button" onClick={() => setCropDraft(null)} className="h-8 rounded-medium px-2.5 text-callout hover:bg-[var(--surface-stack)]">
                    Cancelar
                  </button>
                  <button type="button" onClick={applyCrop} className="h-8 rounded-medium bg-primary px-3 text-callout font-semibold text-white hover:bg-primary-hover">
                    Aplicar
                  </button>
                </div>
              ) : (
                <EditorToolbar
                  tool={tool}
                  onToolChange={(nextTool) => {
                    setTool(nextTool);
                    if (nextTool !== "select") setSelectedId(null);
                  }}
                  onImportImage={() =>
                    void pickImageFile().then((source) => {
                      if (source) void importImages([source]);
                    })
                  }
                />
              )}
            </div>
            {!isCropping && (
              <div className="pointer-events-auto">
                <ToolOptions
                  context={context}
                  defaults={toolDefaults}
                  selected={selected}
                  spotlightOpacity={editorDocument.spotlightOpacity}
                  onChange={changeOption}
                  onSpotlightOpacityChange={(spotlightOpacity, shouldCommit) =>
                    shouldCommit ? history.commit() : history.preview({ ...editorDocument, spotlightOpacity })
                  }
                />
              </div>
            )}
          </div>

          <EditorStage
            document={viewDocument}
            layout={layout}
            assets={assets}
            assetsVersion={assetsVersion}
            tool={isCropping ? "select" : tool}
            toolDefaults={toolDefaults}
            selectedId={isCropping ? null : selectedId}
            editingTextId={editingTextId}
            viewScale={viewScale}
            history={history}
            onFitScaleChange={setFitScale}
            onSelect={setSelectedId}
            onEditText={setEditingTextId}
            onZoomBy={(factor) => setZoomClamped(viewScale * factor)}
            onDropImages={(files) => void Promise.all(files.map(readFileAsDataUrl)).then(importImages)}
            overlay={
              cropDraft && (
                <CropOverlay
                  draft={cropDraft}
                  layout={layout}
                  viewScale={viewScale}
                  aspectRatio={cropAspectRatio}
                  imageWidth={oriented.width}
                  imageHeight={oriented.height}
                  onChange={setCropDraft}
                />
              )
            }
          />

          <div className="absolute top-3 right-3 flex items-center gap-0.5 rounded-xlarge border border-[var(--border-default)] bg-[var(--editor-panel)] p-1 text-callout shadow-sm">
            <button type="button" title="Alejar (Ctrl+-)" onClick={() => setZoomClamped(viewScale / EDITOR_ZOOM_STEP)} className="grid size-7 place-items-center rounded-medium hover:bg-[var(--surface-stack)]">
              −
            </button>
            <button type="button" title="Ajustar a la ventana (Ctrl+0)" onClick={() => setZoom(null)} className="h-7 min-w-14 rounded-medium px-1.5 tabular-nums hover:bg-[var(--surface-stack)]">
              {zoom === null ? "Ajustar" : `${Math.round(viewScale * 100)}%`}
            </button>
            <button type="button" title="Acercar (Ctrl++)" onClick={() => setZoomClamped(viewScale * EDITOR_ZOOM_STEP)} className="grid size-7 place-items-center rounded-medium hover:bg-[var(--surface-stack)]">
              +
            </button>
          </div>
        </div>

        {!isCropping && <InspectorPanel document={editorDocument} onPreview={history.preview} onCommit={history.commit} onApply={history.apply} />}
      </div>

      {isCloseDialogOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40">
          <div className="animate-pop-in w-[380px] rounded-xxlarge border border-[var(--border-default)] bg-[var(--surface-menu)] p-5 shadow-xl">
            <h2 className="text-title3 font-semibold">¿Guardar los cambios?</h2>
            <p className="mt-1 text-body text-[var(--text-subtext)]">Si no los guardas, se perderán los cambios que hiciste en esta captura.</p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={closeForGood} className="h-8 rounded-medium px-3 text-body hover:bg-[var(--surface-stack)]">
                No guardar
              </button>
              <button type="button" onClick={() => setIsCloseDialogOpen(false)} className="h-8 rounded-medium bg-[var(--button-secondary)] px-3 text-body hover:bg-[var(--button-secondary-hover)]">
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void save().then((didSave) => didSave && closeForGood())}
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
