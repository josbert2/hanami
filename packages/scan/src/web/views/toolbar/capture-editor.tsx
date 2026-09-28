import { useSignal } from "@preact/signals";
import { useEffect, useRef } from "preact/hooks";
import { createPortal } from "preact/compat";
import { Icon } from "~web/components/icon";
import {
  CAPTURE_EDITOR_MAX_WIDTH_PX,
  LIBRARY_URL,
  OUTPUT_PREVIEW_Z_INDEX,
  REACT_SCAN_ROOT_ID,
} from "~web/constants";
import {
  ANY_AGENT,
  type ClaudeAgent,
  createAnnotation,
  DELIVERY_MODE_ATTRIBUTE,
  type DeliveryMode,
  fetchClaudeAgents,
} from "~web/utils/agentation-server";
import { playEventSound } from "~web/utils/agentation-sounds";
import { buildLensApiUrl } from "~web/utils/build-lens-api-url";
import { cn } from "~web/utils/helpers";
import { type CaptureImage, signalCaptureEditor } from "~web/utils/page-capture";
import {
  CAPTURE_BACKGROUNDS,
  type CaptureFrame,
  type CaptureShape,
  type CaptureStyle,
  type CaptureTool,
  readCompositionLayout,
  renderCaptureComposition,
} from "~web/utils/render-capture-composition";
import { canvasToPngBlob, uploadCapture } from "~web/utils/upload-capture";
import { getDestinationLabel, readSavedDestination } from "./agentation-send-bar";
import { ChoiceButton, RangeField, SectionTitle } from "./editor-controls";

interface CaptureEditorDialogProps {
  capture: CaptureImage;
}

interface ToolOption {
  value: CaptureTool;
  label: string;
}

interface FrameOption {
  value: CaptureFrame;
  label: string;
}

const TOOL_OPTIONS: Array<ToolOption> = [
  { value: "flecha", label: "Flecha" },
  { value: "rectangulo", label: "Recuadro" },
  { value: "elipse", label: "Círculo" },
  { value: "resaltar", label: "Resaltar" },
  { value: "texto", label: "Texto" },
  { value: "desenfocar", label: "Desenfocar" },
];

const FRAME_OPTIONS: Array<FrameOption> = [
  { value: "ninguno", label: "Sin marco" },
  { value: "navegador", label: "Navegador" },
  { value: "borde", label: "Borde" },
];

const SHAPE_COLORS = ["#8e61e3", "#f43f5e", "#f59e0b", "#10b981", "#0ea5e9", "#111111"];
const HIGHLIGHT_COLOR = "#facc15";
const MIN_SHAPE_SIZE_PX = 4;
const DEFAULT_STYLE: CaptureStyle = {
  background: CAPTURE_BACKGROUNDS[1],
  paddingPercent: 8,
  cornerRadiusPx: 10,
  shadowStrength: 45,
  frame: "navegador",
  watermark: "",
};

const closeEditor = () => {
  signalCaptureEditor.value = null;
};

const CaptureEditorDialog = ({ capture }: CaptureEditorDialogProps) => {
  const captureStyle = useSignal<CaptureStyle>(DEFAULT_STYLE);
  const shapes = useSignal<Array<CaptureShape>>([]);
  const draftShape = useSignal<CaptureShape | null>(null);
  const activeTool = useSignal<CaptureTool | null>("flecha");
  const shapeColor = useSignal(SHAPE_COLORS[1]);
  const pendingText = useSignal("");
  const comment = useSignal("");
  const destination = useSignal(readSavedDestination());
  const agents = useSignal<Array<ClaudeAgent>>([]);
  const feedback = useSignal<string | null>(null);
  const isBusy = useSignal(false);
  const refPreview = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    fetchClaudeAgents().then(
      (claudeAgents) => {
        agents.value = claudeAgents;
      },
      () => {
        agents.value = [];
      },
    );
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        closeEditor();
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        shapes.value = shapes.value.slice(0, -1);
      }
    };
    document.addEventListener("keydown", handleKeyDown, true);
    return () => document.removeEventListener("keydown", handleKeyDown, true);
  }, []);

  const visibleShapes = draftShape.value ? [...shapes.value, draftShape.value] : shapes.value;

  useEffect(() => {
    if (refPreview.current) {
      renderCaptureComposition(refPreview.current, capture.canvas, captureStyle.value, visibleShapes);
    }
  });

  const toImagePoint = (event: PointerEvent) => {
    const previewCanvas = refPreview.current;
    if (!previewCanvas) return null;
    const previewRect = previewCanvas.getBoundingClientRect();
    const layout = readCompositionLayout(capture.canvas.width, capture.canvas.height, captureStyle.value);
    const pixelRatio = previewCanvas.width / previewRect.width;
    return {
      x: Math.min(layout.imageWidth, Math.max(0, (event.clientX - previewRect.left) * pixelRatio - layout.imageX)),
      y: Math.min(layout.imageHeight, Math.max(0, (event.clientY - previewRect.top) * pixelRatio - layout.imageY)),
    };
  };

  const readToolColor = (tool: CaptureTool) => (tool === "resaltar" ? HIGHLIGHT_COLOR : shapeColor.value);

  const updateStyle = (styleChanges: Partial<CaptureStyle>) => {
    captureStyle.value = { ...captureStyle.value, ...styleChanges };
  };

  const buildFinalCanvas = () => {
    const finalCanvas = document.createElement("canvas");
    renderCaptureComposition(finalCanvas, capture.canvas, captureStyle.value, shapes.value);
    return finalCanvas;
  };

  const showFeedback = (text: string) => {
    feedback.value = text;
  };

  const runAction = async (action: () => Promise<string>) => {
    if (isBusy.value) return;
    isBusy.value = true;
    try {
      showFeedback(await action());
    } catch (error) {
      showFeedback(error instanceof Error ? error.message : "Algo falló");
    } finally {
      isBusy.value = false;
    }
  };

  const download = () =>
    runAction(async () => {
      const blobUrl = URL.createObjectURL(await canvasToPngBlob(buildFinalCanvas()));
      const downloadLink = document.createElement("a");
      downloadLink.href = blobUrl;
      downloadLink.download = `captura-${Date.now()}.png`;
      downloadLink.click();
      URL.revokeObjectURL(blobUrl);
      return "Descargada";
    });

  const copy = () =>
    runAction(async () => {
      const imageBlob = await canvasToPngBlob(buildFinalCanvas());
      await navigator.clipboard.write([new ClipboardItem({ "image/png": imageBlob })]);
      return "Copiada al portapapeles";
    });

  const saveToLibrary = () =>
    runAction(async () => {
      await uploadCapture(await canvasToPngBlob(buildFinalCanvas()), "editada");
      return "Guardada en la biblioteca";
    });

  const sendToClaude = (deliveryMode: DeliveryMode) =>
    runAction(async () => {
      const uploadedCapture = await uploadCapture(await canvasToPngBlob(buildFinalCanvas()), capture.kind);
      await createAnnotation({
        comment: comment.value.trim() || "Mira esta captura",
        element: `Captura (${capture.kind})`,
        elementPath: window.location.pathname,
        attributes: {
          tipo: "captura",
          destino: destination.value,
          enviadoEn: new Date().toISOString(),
          [DELIVERY_MODE_ATTRIBUTE]: deliveryMode,
          capturaUrl: uploadedCapture.imageUrl,
          capturaArchivo: uploadedCapture.imagePath,
        },
      });
      playEventSound("sent");
      closeEditor();
      return "Enviada";
    });

  const destinationOptions = [
    { value: ANY_AGENT, label: getDestinationLabel(ANY_AGENT) },
    ...agents.value.map((agent) => ({ value: agent.name, label: agent.name })),
  ];
  if (!destinationOptions.some((option) => option.value === destination.value)) {
    destinationOptions.push({ value: destination.value, label: destination.value });
  }

  return (
    <div
      className="fixed inset-0 flex items-center justify-center p-4 bg-black/70"
      style={{ zIndex: OUTPUT_PREVIEW_Z_INDEX }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Editor de captura"
        className="box-border flex flex-col w-full h-[90vh] overflow-hidden rounded-xl bg-[#0a0a0a] text-white text-[12px] font-mono shadow-2xl"
        style={{ maxWidth: CAPTURE_EDITOR_MAX_WIDTH_PX, border: "1px solid #262626" }}
      >
        <div className="flex items-center gap-2" style={{ padding: "12px 16px", borderBottom: "1px solid #1f1f1f" }}>
          <span className="font-medium">Editor de captura</span>
          <span className="text-[11px] text-[#666]">
            {capture.canvas.width}×{capture.canvas.height}px
          </span>
          <a
            href={buildLensApiUrl(LIBRARY_URL)}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto text-[11px] text-[#b8a2f0] no-underline hover:text-[#cdb8ff]"
          >
            Biblioteca
          </a>
          <button
            type="button"
            aria-label="Cerrar"
            onClick={closeEditor}
            className="flex items-center justify-center w-8 h-8 rounded-md text-[#999] hover:text-white hover:bg-[#1a1a1a]"
          >
            <Icon name="icon-close" size={13} />
          </button>
        </div>

        <div className="flex flex-1 min-h-0">
          <div
            className="flex flex-1 min-w-0 items-center justify-center overflow-hidden"
            style={{
              padding: "20px",
              backgroundColor: "#050505",
              backgroundImage:
                "linear-gradient(45deg, #111 25%, transparent 25%), linear-gradient(-45deg, #111 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #111 75%), linear-gradient(-45deg, transparent 75%, #111 75%)",
              backgroundSize: "20px 20px",
              backgroundPosition: "0 0, 0 10px, 10px -10px, -10px 0",
            }}
          >
            <canvas
              ref={refPreview}
              className={cn("block max-w-full max-h-full", activeTool.value ? "cursor-crosshair" : "cursor-default")}
              style={{ objectFit: "contain" }}
              onPointerDown={(event) => {
                const tool = activeTool.value;
                const point = toImagePoint(event);
                if (!tool || !point) return;
                if (tool === "texto") {
                  const text = pendingText.value.trim();
                  if (!text) {
                    showFeedback("Escribe el texto en el panel y después haz clic donde va");
                    return;
                  }
                  shapes.value = [
                    ...shapes.value,
                    { tool, color: shapeColor.value, startX: point.x, startY: point.y, endX: point.x, endY: point.y, text },
                  ];
                  return;
                }
                event.currentTarget.setPointerCapture(event.pointerId);
                draftShape.value = {
                  tool,
                  color: readToolColor(tool),
                  startX: point.x,
                  startY: point.y,
                  endX: point.x,
                  endY: point.y,
                };
              }}
              onPointerMove={(event) => {
                const point = toImagePoint(event);
                if (!draftShape.value || !point) return;
                draftShape.value = { ...draftShape.value, endX: point.x, endY: point.y };
              }}
              onPointerUp={() => {
                const finishedShape = draftShape.value;
                draftShape.value = null;
                if (!finishedShape) return;
                const shapeSize = Math.hypot(finishedShape.endX - finishedShape.startX, finishedShape.endY - finishedShape.startY);
                if (shapeSize >= MIN_SHAPE_SIZE_PX) shapes.value = [...shapes.value, finishedShape];
              }}
            />
          </div>

          <aside
            className="box-border flex flex-col gap-4 w-[300px] shrink-0 overflow-y-auto"
            style={{ padding: "16px", borderLeft: "1px solid #1f1f1f" }}
          >
            <div className="flex flex-col gap-2">
              <SectionTitle>Anotar</SectionTitle>
              <div className="grid grid-cols-3 gap-1">
                {TOOL_OPTIONS.map((toolOption) => (
                  <ChoiceButton
                    key={toolOption.value}
                    isActive={activeTool.value === toolOption.value}
                    onClick={() => {
                      activeTool.value = activeTool.value === toolOption.value ? null : toolOption.value;
                    }}
                  >
                    {toolOption.label}
                  </ChoiceButton>
                ))}
              </div>
              {activeTool.value === "texto" && (
                <input
                  type="text"
                  value={pendingText.value}
                  onInput={(event) => {
                    pendingText.value = event.currentTarget.value;
                  }}
                  placeholder="Texto y después clic en la imagen"
                  className="box-border h-8 px-2 rounded bg-[#141414] text-white outline-none focus:border-[#8e61e3]"
                  style={{ border: "1px solid #262626" }}
                />
              )}
              <div className="flex items-center gap-1.5">
                {SHAPE_COLORS.map((colorOption) => (
                  <button
                    key={colorOption}
                    type="button"
                    aria-label={`Color ${colorOption}`}
                    aria-pressed={shapeColor.value === colorOption}
                    onClick={() => {
                      shapeColor.value = colorOption;
                    }}
                    className="w-6 h-6 rounded-full"
                    style={{
                      background: colorOption,
                      border: "2px solid #0a0a0a",
                      boxShadow: shapeColor.value === colorOption ? "0 0 0 2px #cdb8ff" : "0 0 0 1px #333",
                    }}
                  />
                ))}
                <button
                  type="button"
                  disabled={!shapes.value.length}
                  onClick={() => {
                    shapes.value = shapes.value.slice(0, -1);
                  }}
                  className="ml-auto h-7 px-2 rounded text-[11px] text-[#bbb] hover:text-white disabled:opacity-30"
                >
                  Deshacer
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <SectionTitle>Fondo</SectionTitle>
              <div className="grid grid-cols-4 gap-1.5">
                {CAPTURE_BACKGROUNDS.map((backgroundOption) => (
                  <button
                    key={backgroundOption.id}
                    type="button"
                    title={backgroundOption.label}
                    aria-label={backgroundOption.label}
                    aria-pressed={captureStyle.value.background.id === backgroundOption.id}
                    onClick={() => updateStyle({ background: backgroundOption })}
                    className="h-9 rounded-md"
                    style={{
                      background: backgroundOption.stops
                        ? `linear-gradient(135deg, ${backgroundOption.stops.join(", ")})`
                        : (backgroundOption.fill ?? "repeating-conic-gradient(#222 0% 25%, #111 0% 50%) 50% / 10px 10px"),
                      boxShadow:
                        captureStyle.value.background.id === backgroundOption.id
                          ? "0 0 0 2px #0a0a0a, 0 0 0 3.5px #8e61e3"
                          : "0 0 0 1px #262626",
                    }}
                  />
                ))}
              </div>
              <RangeField
                label="Espacio"
                value={captureStyle.value.paddingPercent}
                max={20}
                onChange={(paddingPercent) => updateStyle({ paddingPercent })}
              />
              <RangeField
                label="Esquinas"
                value={captureStyle.value.cornerRadiusPx}
                max={32}
                onChange={(cornerRadiusPx) => updateStyle({ cornerRadiusPx })}
              />
              <RangeField
                label="Sombra"
                value={captureStyle.value.shadowStrength}
                max={100}
                onChange={(shadowStrength) => updateStyle({ shadowStrength })}
              />
            </div>

            <div className="flex flex-col gap-2">
              <SectionTitle>Marco</SectionTitle>
              <div className="grid grid-cols-3 gap-1">
                {FRAME_OPTIONS.map((frameOption) => (
                  <ChoiceButton
                    key={frameOption.value}
                    isActive={captureStyle.value.frame === frameOption.value}
                    onClick={() => updateStyle({ frame: frameOption.value })}
                  >
                    {frameOption.label}
                  </ChoiceButton>
                ))}
              </div>
            </div>

            <label className="flex flex-col gap-2">
              <SectionTitle>Marca de agua</SectionTitle>
              <input
                type="text"
                value={captureStyle.value.watermark}
                onInput={(event) => updateStyle({ watermark: event.currentTarget.value })}
                placeholder="wasin.ai"
                className="box-border h-8 px-2 rounded bg-[#141414] text-white outline-none focus:border-[#8e61e3]"
                style={{ border: "1px solid #262626" }}
              />
            </label>

            <div className="flex flex-col gap-2">
              <SectionTitle>Exportar</SectionTitle>
              <div className="grid grid-cols-3 gap-1">
                <ChoiceButton isActive={false} onClick={() => void copy()}>
                  Copiar
                </ChoiceButton>
                <ChoiceButton isActive={false} onClick={() => void download()}>
                  Descargar
                </ChoiceButton>
                <ChoiceButton isActive={false} onClick={() => void saveToLibrary()}>
                  Guardar
                </ChoiceButton>
              </div>
            </div>

            <div className="flex flex-col gap-2 mt-auto pt-3" style={{ borderTop: "1px solid #1f1f1f" }}>
              <SectionTitle>Enviar a Claude</SectionTitle>
              <textarea
                value={comment.value}
                onInput={(event) => {
                  comment.value = event.currentTarget.value;
                }}
                rows={3}
                placeholder="¿Qué debería mirar Claude en la captura?"
                className="box-border w-full p-2 rounded bg-[#141414] text-[12px] leading-5 text-white resize-none outline-none focus:border-[#8e61e3]"
                style={{ border: "1px solid #262626" }}
              />
              <select
                value={destination.value}
                onChange={(event) => {
                  destination.value = event.currentTarget.value;
                }}
                className="box-border h-8 px-2 rounded bg-[#141414] text-white outline-none"
                style={{ border: "1px solid #262626" }}
              >
                {destinationOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <div className="flex">
                <button
                  type="button"
                  disabled={isBusy.value}
                  onClick={() => void sendToClaude("ahora")}
                  className="flex flex-1 items-center justify-center gap-1.5 h-8 rounded-l bg-[#8e61e3] text-white hover:opacity-90 disabled:opacity-50"
                >
                  <Icon name="icon-send" size={12} />
                  Enviar
                </button>
                <button
                  type="button"
                  disabled={isBusy.value}
                  onClick={() => void sendToClaude("cola")}
                  className="flex items-center gap-1 h-8 px-2.5 rounded-r bg-[#6f4bb8] text-white hover:opacity-90 disabled:opacity-50"
                  style={{ borderLeft: "1px solid #5a3d96" }}
                >
                  <Icon name="icon-history" size={12} />
                  A la cola
                </button>
              </div>
              {feedback.value && <div className="text-[11px] text-[#b8a2f0]">{feedback.value}</div>}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};

export const CaptureEditor = () => {
  const shadowRoot = document.getElementById(REACT_SCAN_ROOT_ID)?.shadowRoot;
  const capture = signalCaptureEditor.value;
  if (!shadowRoot || !capture) return null;
  return createPortal(<CaptureEditorDialog capture={capture} />, shadowRoot);
};
