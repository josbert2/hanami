import { useSignal } from "@preact/signals";
import { useEffect, useRef } from "preact/hooks";
import { createPortal } from "preact/compat";
import { Icon } from "~web/components/icon";
import {
  OUTPUT_PREVIEW_Z_INDEX,
  REACT_SCAN_ROOT_ID,
  RECORDING_MODAL_MAX_WIDTH_PX,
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
import {
  dismissScreenRecording,
  formatRecordingSteps,
  type RecordingResult,
  signalScreenRecording,
} from "~web/utils/screen-recording";
import { getDestinationLabel, readSavedDestination } from "./agentation-send-bar";
import { signalVideoEditorRecording } from "./video-editor";

interface RecordingReadyProps {
  result: RecordingResult;
}

export const RECORDING_TYPE = "grabacion";

const SECONDS_PER_MINUTE = 60;
const LIME = "#d4f36b";
const LIME_FG = "#1a1f05";
const PANEL_FONT = "Inter, system-ui, sans-serif";

const formatDuration = (totalSeconds: number) => {
  const seconds = Math.max(0, Math.round(totalSeconds));
  return `${Math.floor(seconds / SECONDS_PER_MINUTE)}:${String(seconds % SECONDS_PER_MINUTE).padStart(2, "0")}`;
};

const RecordingReady = ({ result }: RecordingReadyProps) => {
  const comment = useSignal("");
  const destination = useSignal(readSavedDestination());
  const agents = useSignal<Array<ClaudeAgent>>([]);
  const isSending = useSignal(false);
  const errorMessage = useSignal<string | null>(null);
  const refVideo = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    fetchClaudeAgents().then(
      (claudeAgents) => {
        agents.value = claudeAgents;
      },
      () => {
        agents.value = [];
      },
    );
  }, []);

  const send = (deliveryMode: DeliveryMode) => {
    if (isSending.value) return;
    isSending.value = true;
    errorMessage.value = null;
    createAnnotation({
      comment: comment.value.trim() || "Mira esta grabación de pantalla",
      element: `Grabación de pantalla (${Math.round(result.durationSeconds)} s)`,
      elementPath: window.location.pathname,
      attributes: {
        tipo: RECORDING_TYPE,
        destino: destination.value,
        enviadoEn: new Date().toISOString(),
        [DELIVERY_MODE_ATTRIBUTE]: deliveryMode,
        grabacionUrl: result.videoUrl,
        grabacionArchivo: result.videoPath,
        grabacionFotogramas: JSON.stringify(result.framePaths),
        grabacionPasos: formatRecordingSteps(result.steps),
        grabacionDuracion: String(result.durationSeconds),
        grabacionViewport: result.viewport,
      },
    })
      .then(() => {
        playEventSound("sent");
        dismissScreenRecording();
      })
      .catch(() => {
        errorMessage.value = "No se pudo conectar con Agentation";
      })
      .finally(() => {
        isSending.value = false;
      });
  };

  const destinationOptions = [
    { value: ANY_AGENT, label: getDestinationLabel(ANY_AGENT) },
    ...agents.value.map((agent) => ({ value: agent.name, label: agent.name })),
  ];
  if (!destinationOptions.some((option) => option.value === destination.value)) {
    destinationOptions.push({ value: destination.value, label: destination.value });
  }

  const stepCount = result.steps.length;
  const duration = result.durationSeconds || 1;
  return (
    <>
      <div className="relative">
        <video ref={refVideo} src={result.videoUrl} controls className="block w-full max-h-[52vh] rounded-2xl bg-black" />
        <div className="absolute left-3 top-3 flex items-center gap-1.5 pointer-events-none">
          <span className="flex items-center gap-1.5 h-6 px-2.5 rounded-full bg-[#121212]/85 text-[12px] font-medium tabular-nums">
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: LIME }} />
            Grabación lista · {formatDuration(result.durationSeconds)}
          </span>
          <span className="flex items-center h-6 px-2.5 rounded-full bg-[#121212]/85 text-[12px] text-[#f5f5f4]/70">
            {stepCount ? `${stepCount} ${stepCount === 1 ? "paso" : "pasos"}` : "Sin clics registrados"}
          </span>
        </div>
        <div className="absolute right-3 top-3 flex items-center gap-1.5">
          <button
            type="button"
            title="Editar video"
            aria-label="Editar video"
            onClick={() => {
              signalVideoEditorRecording.value = result;
            }}
            className="flex items-center justify-center w-8 h-8 rounded-full bg-[#121212]/85 text-[#f5f5f4]/80 hover:text-[#f5f5f4] hover:bg-[#121212]"
          >
            <Icon name="icon-edit-2" size={16} />
          </button>
          <button
            type="button"
            title="Cerrar (Esc)"
            aria-label="Cerrar"
            onClick={dismissScreenRecording}
            className="flex items-center justify-center w-8 h-8 rounded-full bg-[#121212]/85 text-[#f5f5f4]/80 hover:text-[#f5f5f4] hover:bg-[#121212]"
          >
            <Icon name="icon-close-circle" size={18} />
          </button>
        </div>
      </div>
      {stepCount > 0 && (
        // The steps Claude gets, as marks along the video: hover to read one, click to jump there.
        <div className="relative h-5 mx-3" aria-label="Pasos que registré">
          <span className="absolute left-0 right-0 top-[9px] h-0.5 rounded-full bg-[#262626]" />
          {result.steps.map((step, stepIndex) => (
            <button
              key={`${step.seconds}-${stepIndex}`}
              type="button"
              title={`${step.seconds.toFixed(1)} s · ${step.text}`}
              aria-label={`${step.seconds.toFixed(1)} s · ${step.text}`}
              onClick={() => {
                if (refVideo.current) refVideo.current.currentTime = step.seconds;
              }}
              className="absolute top-1 w-3 h-3 -ml-1.5 rounded-full bg-[#121212] hover:scale-125"
              style={{
                left: `${Math.min(100, (step.seconds / duration) * 100)}%`,
                border: `2px solid ${LIME}`,
              }}
            />
          ))}
        </div>
      )}
      <div className="flex flex-col gap-2 p-3 pb-2 rounded-[20px] bg-[#1c1c1c]">
        <textarea
          value={comment.value}
          onInput={(event) => {
            comment.value = event.currentTarget.value;
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
              event.preventDefault();
              send("ahora");
            }
          }}
          rows={2}
          aria-label="¿Qué tiene que ver Claude?"
          placeholder="¿Qué tiene que ver Claude? Ej.: al guardar el formulario se queda cargando y no aparece el aviso…"
          className="box-border w-full px-1 bg-transparent text-[13px] leading-5 text-[#f5f5f4] placeholder:text-[#f5f5f4]/35 resize-none outline-none border-0"
        />
        <div className="flex items-center gap-1.5">
          <label className="flex items-center gap-2 min-w-0 h-8 pl-3 pr-2 rounded-full bg-[#262626]">
            <span className="shrink-0 text-[12px] text-[#f5f5f4]/55">Para</span>
            <select
              value={destination.value}
              onChange={(event) => {
                destination.value = event.currentTarget.value;
              }}
              className="min-w-0 max-w-[180px] h-full bg-transparent text-[13px] text-[#f5f5f4] outline-none cursor-pointer"
            >
              {destinationOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          {result.framePaths.length > 0 && (
            <span className="shrink-0 flex items-center h-8 px-3 rounded-full bg-[#262626] text-[12px] text-[#f5f5f4]/55 tabular-nums">
              {result.framePaths.length} {result.framePaths.length === 1 ? "fotograma" : "fotogramas"}
            </span>
          )}
          <span className="flex-1" />
          <button
            type="button"
            title="Descartar"
            aria-label="Descartar"
            onClick={dismissScreenRecording}
            className="flex items-center justify-center w-8 h-8 shrink-0 rounded-full text-[#f5f5f4]/55 hover:text-[#f5f5f4] hover:bg-[#262626]"
          >
            <Icon name="icon-trash-2" size={16} />
          </button>
          <button
            type="button"
            disabled={isSending.value}
            onClick={() => send("cola")}
            className="flex items-center gap-2 h-8 px-3 shrink-0 rounded-full bg-[#262626] text-[13px] font-medium text-[#f5f5f4] hover:bg-[#2e2e2e] disabled:opacity-50"
          >
            <Icon name="icon-clock" size={16} />A la cola
          </button>
          <button
            type="button"
            title="Enviar (Ctrl+Enter)"
            aria-label="Enviar"
            disabled={isSending.value}
            onClick={() => send("ahora")}
            className="flex items-center justify-center w-9 h-9 shrink-0 rounded-full hover:opacity-90 disabled:opacity-50"
            style={{ background: LIME, color: LIME_FG }}
          >
            <Icon name="icon-send-2" size={16} />
          </button>
        </div>
      </div>
      {errorMessage.value && <div className="px-1 text-[12px] text-[#f87171]">{errorMessage.value}</div>}
    </>
  );
};

const RecordingDialog = () => {
  const recordingState = signalScreenRecording.value;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key !== "Escape" ||
        signalScreenRecording.value.status === "uploading" ||
        signalVideoEditorRecording.value
      ) {
        return;
      }
      event.stopPropagation();
      dismissScreenRecording();
    };
    document.addEventListener("keydown", handleKeyDown, true);
    return () => document.removeEventListener("keydown", handleKeyDown, true);
  }, []);

  return (
    <div
      className="fixed inset-0 flex items-center justify-center p-4 bg-black/60"
      style={{ zIndex: OUTPUT_PREVIEW_Z_INDEX }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Grabación de pantalla"
        className="box-border flex flex-col gap-2.5 w-full max-h-[90vh] overflow-y-auto p-2.5 rounded-3xl bg-[#121212] text-[#f5f5f4] text-[13px] shadow-2xl"
        style={{
          maxWidth: RECORDING_MODAL_MAX_WIDTH_PX,
          border: "1px solid rgba(255,255,255,0.08)",
          fontFamily: PANEL_FONT,
        }}
      >
        {recordingState.status !== "ready" && (
          <div className="flex items-center gap-2 pl-2">
            <span
              className="w-2 h-2 rounded-full"
              style={{ background: recordingState.status === "error" ? "#f87171" : LIME }}
            />
            <span className="text-[14px] font-semibold">
              {recordingState.status === "uploading" ? "Guardando la grabación…" : "No se pudo guardar"}
            </span>
            {recordingState.status !== "uploading" && (
              <button
                type="button"
                aria-label="Cerrar"
                onClick={dismissScreenRecording}
                className="flex items-center justify-center w-8 h-8 ml-auto rounded-full text-[#f5f5f4]/55 hover:text-[#f5f5f4] hover:bg-[#1c1c1c]"
              >
                <Icon name="icon-close-circle" size={18} />
              </button>
            )}
          </div>
        )}
        {recordingState.status === "uploading" && (
          <div className="lens-shimmer-text px-2 pb-1 text-[13px]">
            Subiendo el video y sacando fotogramas para Claude…
          </div>
        )}
        {recordingState.status === "error" && (
          <div className="px-2 pb-1 text-[13px] text-[#f87171]">
            {recordingState.message}. ¿Está corriendo el playground del lens (:4330)?
          </div>
        )}
        {recordingState.status === "ready" && <RecordingReady result={recordingState.result} />}
      </div>
    </div>
  );
};

export const RecordingModal = () => {
  const shadowRoot = document.getElementById(REACT_SCAN_ROOT_ID)?.shadowRoot;
  const recordingStatus = signalScreenRecording.value.status;
  if (!shadowRoot || recordingStatus === "idle" || recordingStatus === "recording") return null;
  return createPortal(<RecordingDialog />, shadowRoot);
};
