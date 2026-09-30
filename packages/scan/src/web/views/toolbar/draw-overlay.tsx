import { useSignal } from "@preact/signals";
import { useEffect, useRef } from "preact/hooks";
import { createPortal } from "preact/compat";
import { Icon } from "~web/components/icon";
import { DRAW_OVERLAY_Z_INDEX, REACT_SCAN_ROOT_ID } from "~web/constants";
import {
  ANY_AGENT,
  type ClaudeAgent,
  createAnnotation,
  DELIVERY_MODE_ATTRIBUTE,
  type DeliveryMode,
  fetchClaudeAgents,
} from "~web/utils/agentation-server";
import { playEventSound } from "~web/utils/agentation-sounds";
import {
  type AnnotationPriority,
  DEFAULT_PRIORITY,
  LABELS_ATTRIBUTE,
  PRIORITY_ATTRIBUTE,
  PRIORITY_OPTIONS,
} from "~web/utils/annotation-priority";
import { cn } from "~web/utils/helpers";
import { captureVisibleCanvas, readViewportCaptureScale } from "~web/utils/page-capture";
import {
  type DrawPoint,
  type DrawShape,
  type DrawTool,
  paintShapes,
  signalIsDrawing,
  stopScreenDrawing,
} from "~web/utils/screen-drawing";
import { canvasToPngBlob, uploadCapture } from "~web/utils/upload-capture";
import { getDestinationLabel, readSavedDestination } from "./agentation-send-bar";

interface ToolOption {
  id: DrawTool;
  label: string;
}

const TOOL_OPTIONS: Array<ToolOption> = [
  { id: "flecha", label: "Flecha" },
  { id: "rectangulo", label: "Recuadro" },
  { id: "circulo", label: "Círculo" },
  { id: "lapiz", label: "Lápiz" },
  { id: "texto", label: "Texto" },
];

const DRAW_COLORS = ["#ef4444", "#8e61e3", "#f59e0b", "#22c55e", "#ffffff"];

const DrawSurface = () => {
  const refCanvas = useRef<HTMLCanvasElement>(null);
  const shapes = useSignal<Array<DrawShape>>([]);
  const draftShape = useSignal<DrawShape | null>(null);
  const tool = useSignal<DrawTool>("flecha");
  const color = useSignal(DRAW_COLORS[0]);
  const textDraft = useSignal<{ point: DrawPoint; value: string } | null>(null);
  const isComposing = useSignal(false);
  const comment = useSignal("");
  const priority = useSignal<AnnotationPriority>(DEFAULT_PRIORITY);
  const destination = useSignal(readSavedDestination());
  const agents = useSignal<Array<ClaudeAgent>>([]);
  const status = useSignal<string | null>(null);

  const repaint = () => {
    const canvas = refCanvas.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    paintShapes(context, draftShape.value ? [...shapes.value, draftShape.value] : shapes.value, window.devicePixelRatio);
  };

  useEffect(() => {
    const canvas = refCanvas.current;
    if (!canvas) return;
    canvas.width = window.innerWidth * window.devicePixelRatio;
    canvas.height = window.innerHeight * window.devicePixelRatio;
    fetchClaudeAgents().then(
      (claudeAgents) => {
        agents.value = claudeAgents;
      },
      () => {},
    );
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !textDraft.peek()) {
        event.stopPropagation();
        stopScreenDrawing();
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z" && !textDraft.peek()) {
        event.preventDefault();
        shapes.value = shapes.value.slice(0, -1);
      }
    };
    document.addEventListener("keydown", handleKeyDown, true);
    return () => document.removeEventListener("keydown", handleKeyDown, true);
  }, []);

  useEffect(repaint, [shapes.value, draftShape.value]);

  const startShape = (event: PointerEvent) => {
    if (isComposing.value) return;
    const point = { x: event.clientX, y: event.clientY };
    if (tool.value === "texto") {
      textDraft.value = { point, value: "" };
      return;
    }
    draftShape.value = { tool: tool.value, color: color.value, points: [point] };
    const handlePointerMove = (moveEvent: PointerEvent) => {
      const current = draftShape.peek();
      if (!current) return;
      const nextPoint = { x: moveEvent.clientX, y: moveEvent.clientY };
      draftShape.value = {
        ...current,
        points: current.tool === "lapiz" ? [...current.points, nextPoint] : [current.points[0], nextPoint],
      };
    };
    const handlePointerUp = () => {
      document.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("pointerup", handlePointerUp);
      const finished = draftShape.peek();
      draftShape.value = null;
      if (finished && finished.points.length > 1) shapes.value = [...shapes.value, finished];
    };
    document.addEventListener("pointermove", handlePointerMove);
    document.addEventListener("pointerup", handlePointerUp);
  };

  const commitText = () => {
    const draft = textDraft.peek();
    textDraft.value = null;
    if (draft?.value.trim()) {
      shapes.value = [...shapes.value, { tool: "texto", color: color.value, points: [draft.point], text: draft.value.trim() }];
    }
  };

  const send = async (deliveryMode: DeliveryMode) => {
    status.value = "Capturando la pantalla…";
    try {
      const scale = readViewportCaptureScale();
      const captureCanvas = await captureVisibleCanvas(scale);
      const context = captureCanvas.getContext("2d");
      if (context) paintShapes(context, shapes.value, scale);
      status.value = "Enviando…";
      const uploadedCapture = await uploadCapture(await canvasToPngBlob(captureCanvas), "dibujo");
      await createAnnotation({
        comment: comment.value.trim() || "Mira lo que marqué en la pantalla",
        element: `Dibujo sobre la pantalla (${shapes.value.length} marcas)`,
        elementPath: window.location.pathname,
        attributes: {
          tipo: "captura",
          destino: destination.value,
          enviadoEn: new Date().toISOString(),
          [DELIVERY_MODE_ATTRIBUTE]: deliveryMode,
          capturaUrl: uploadedCapture.imageUrl,
          capturaArchivo: uploadedCapture.imagePath,
          ...(priority.value !== DEFAULT_PRIORITY && { [PRIORITY_ATTRIBUTE]: priority.value }),
          [LABELS_ATTRIBUTE]: "Dibujo",
        },
      });
      playEventSound("sent");
      stopScreenDrawing();
    } catch (error) {
      status.value = `No se pudo enviar: ${error instanceof Error ? error.message : String(error)}`;
    }
  };

  const destinationOptions = [ANY_AGENT, ...agents.value.map((agent) => agent.name)];
  if (!destinationOptions.includes(destination.value)) destinationOptions.push(destination.value);

  return (
    <div className="fixed inset-0 font-mono text-[11px]" style={{ zIndex: DRAW_OVERLAY_Z_INDEX }}>
      <canvas
        ref={refCanvas}
        onPointerDown={startShape}
        className="absolute inset-0 w-full h-full"
        style={{ cursor: tool.value === "texto" ? "text" : "crosshair", background: "rgba(0, 0, 0, 0.04)" }}
      />

      {textDraft.value && (
        <input
          autoFocus
          value={textDraft.value.value}
          onInput={(event) => {
            if (textDraft.value) textDraft.value = { ...textDraft.value, value: event.currentTarget.value };
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") commitText();
            if (event.key === "Escape") textDraft.value = null;
          }}
          onBlur={commitText}
          placeholder="Escribe y Enter"
          className="absolute h-7 px-2 rounded bg-[#0a0a0a] text-[14px] text-white outline-none"
          style={{ left: textDraft.value.point.x - 6, top: textDraft.value.point.y - 22, border: `1px solid ${color.value}` }}
        />
      )}

      <div
        className="absolute left-1/2 top-4 -translate-x-1/2 flex items-center gap-1 p-1.5 rounded-lg bg-[#0a0a0a] text-white shadow-2xl"
        style={{ border: "1px solid #222" }}
      >
        {TOOL_OPTIONS.map((toolOption) => (
          <button
            key={toolOption.id}
            type="button"
            aria-pressed={tool.value === toolOption.id}
            onClick={() => {
              tool.value = toolOption.id;
            }}
            className={cn(
              "h-7 px-2 rounded",
              tool.value === toolOption.id ? "bg-[#8e61e3]/25 text-[#cdb8ff]" : "text-[#999] hover:text-white hover:bg-[#1e1e1e]",
            )}
          >
            {toolOption.label}
          </button>
        ))}
        <span className="w-px h-5 mx-1 bg-[#222]" />
        {DRAW_COLORS.map((drawColor) => (
          <button
            key={drawColor}
            type="button"
            aria-label={`Color ${drawColor}`}
            aria-pressed={color.value === drawColor}
            onClick={() => {
              color.value = drawColor;
            }}
            className="w-5 h-5 rounded-full"
            style={{
              background: drawColor,
              boxShadow: color.value === drawColor ? `0 0 0 2px #0a0a0a, 0 0 0 3.5px ${drawColor}` : "none",
            }}
          />
        ))}
        <span className="w-px h-5 mx-1 bg-[#222]" />
        <button
          type="button"
          title="Deshacer (Ctrl+Z)"
          disabled={!shapes.value.length}
          onClick={() => {
            shapes.value = shapes.value.slice(0, -1);
          }}
          className="h-7 px-2 rounded text-[#999] hover:text-white hover:bg-[#1e1e1e] disabled:opacity-40"
        >
          Deshacer
        </button>
        <button
          type="button"
          onClick={stopScreenDrawing}
          className="h-7 px-2 rounded text-[#999] hover:text-white hover:bg-[#1e1e1e]"
        >
          Cancelar
        </button>
        <button
          type="button"
          disabled={!shapes.value.length}
          onClick={() => {
            isComposing.value = true;
          }}
          className="h-7 px-3 rounded bg-[#8e61e3] text-white hover:opacity-90 disabled:opacity-40"
        >
          Listo
        </button>
      </div>

      {isComposing.value && (
        <div
          className="absolute left-1/2 top-16 -translate-x-1/2 flex flex-col gap-2 w-[380px] p-3 rounded-lg bg-[#0a0a0a] text-white shadow-2xl"
          style={{ border: "1px solid #222" }}
        >
          <textarea
            autoFocus
            value={comment.value}
            onInput={(event) => {
              comment.value = event.currentTarget.value;
            }}
            rows={3}
            placeholder="¿Qué tiene que hacer Claude con lo que marcaste?"
            className="box-border w-full p-2 rounded bg-[#141414] text-[12px] leading-5 text-white resize-none outline-none focus:border-[#8e61e3]"
            style={{ border: "1px solid #222" }}
          />
          <div className="flex items-center gap-1">
            {PRIORITY_OPTIONS.map((priorityOption) => (
              <button
                key={priorityOption.id}
                type="button"
                onClick={() => {
                  priority.value = priorityOption.id;
                }}
                className="h-6 px-2 rounded text-[10.5px]"
                style={{
                  color: priority.value === priorityOption.id ? priorityOption.color : "#888",
                  background: priority.value === priorityOption.id ? `${priorityOption.color}26` : "#141414",
                  border: `1px solid ${priority.value === priorityOption.id ? `${priorityOption.color}99` : "#222"}`,
                }}
              >
                {priorityOption.label}
              </button>
            ))}
            <select
              value={destination.value}
              onChange={(event) => {
                destination.value = event.currentTarget.value;
              }}
              className="ml-auto h-6 px-1 rounded bg-[#141414] text-white outline-none"
              style={{ border: "1px solid #222" }}
            >
              {destinationOptions.map((destinationOption) => (
                <option key={destinationOption} value={destinationOption}>
                  {getDestinationLabel(destinationOption)}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                isComposing.value = false;
              }}
              className="h-7 px-2.5 rounded text-[#999] hover:text-white hover:bg-[#1e1e1e]"
            >
              Seguir dibujando
            </button>
            <button
              type="button"
              onClick={() => void send("cola")}
              className="ml-auto flex items-center gap-1 h-7 px-2.5 rounded bg-[#1a1426] text-[#cdb8ff] hover:bg-[#221a33]"
              style={{ border: "1px solid #3a2a5c" }}
            >
              <Icon name="icon-history" size={12} />A la cola
            </button>
            <button
              type="button"
              onClick={() => void send("ahora")}
              className="flex items-center gap-1 h-7 px-3 rounded bg-[#8e61e3] text-white hover:opacity-90"
            >
              <Icon name="icon-send" size={12} />
              Enviar
            </button>
          </div>
          {status.value && <div className="text-[10.5px] text-[#aaa]">{status.value}</div>}
        </div>
      )}
    </div>
  );
};

export const DrawOverlay = () => {
  const shadowRoot = document.getElementById(REACT_SCAN_ROOT_ID)?.shadowRoot;
  if (!shadowRoot || !signalIsDrawing.value) return null;
  return createPortal(<DrawSurface />, shadowRoot);
};
