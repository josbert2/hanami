import { useSignal } from "@preact/signals";
import { useEffect } from "preact/hooks";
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
import { cn } from "~web/utils/helpers";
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

const RecordingReady = ({ result }: RecordingReadyProps) => {
  const comment = useSignal("");
  const destination = useSignal(readSavedDestination());
  const agents = useSignal<Array<ClaudeAgent>>([]);
  const isSending = useSignal(false);
  const errorMessage = useSignal<string | null>(null);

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

  return (
    <>
      <video
        src={result.videoUrl}
        controls
        className="block w-full max-h-[42vh] rounded-lg bg-black"
        style={{ border: "1px solid #222" }}
      />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 min-h-0">
        <div className="flex flex-col gap-1.5 min-h-0">
          <span className="text-[10.5px] text-[#888]">
            Pasos que registré ({result.steps.length}) · {result.framePaths.length} fotogramas para Claude
          </span>
          <ol
            className="box-border flex flex-col gap-0.5 m-0 p-2 list-none overflow-y-auto rounded bg-[#101010] max-h-[150px]"
            style={{ border: "1px solid #1c1c1c" }}
          >
            {result.steps.length ? (
              result.steps.map((step, stepIndex) => (
                <li key={`${step.seconds}-${stepIndex}`} className="flex gap-2 text-[10.5px] leading-4">
                  <span className="shrink-0 tabular-nums text-[#555]">{step.seconds.toFixed(1)} s</span>
                  <span className="min-w-0 break-words text-[#bbb]">{step.text}</span>
                </li>
              ))
            ) : (
              <li className="text-[10.5px] text-[#666]">No hubo clics ni cambios en la página.</li>
            )}
          </ol>
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="text-[10.5px] text-[#888]">¿Qué tiene que ver Claude?</span>
          <textarea
            value={comment.value}
            onInput={(event) => {
              comment.value = event.currentTarget.value;
            }}
            rows={5}
            placeholder="Al guardar el formulario se queda cargando y no aparece el aviso…"
            className="box-border w-full p-2 rounded bg-[#141414] text-[12px] leading-5 text-white resize-none outline-none focus:border-[#8e61e3]"
            style={{ border: "1px solid #222" }}
          />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 flex-1 min-w-[200px]">
          <span className="shrink-0 text-[10.5px] text-[#888]">Enviar a</span>
          <select
            value={destination.value}
            onChange={(event) => {
              destination.value = event.currentTarget.value;
            }}
            className="box-border flex-1 h-8 px-2 rounded bg-[#141414] text-white outline-none"
            style={{ border: "1px solid #222" }}
          >
            {destinationOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={() => {
            signalVideoEditorRecording.value = result;
          }}
          className="flex items-center gap-1.5 h-8 px-3 rounded text-[#cdb8ff] bg-[#1a1426] hover:bg-[#221a33]"
          style={{ border: "1px solid #3a2a5c" }}
        >
          <Icon name="icon-pencil" size={12} />
          Editar video
        </button>
        <button
          type="button"
          onClick={dismissScreenRecording}
          className="h-8 px-3 rounded text-[#999] hover:text-white hover:bg-[#1e1e1e]"
        >
          Descartar
        </button>
        <div className="flex">
          <button
            type="button"
            disabled={isSending.value}
            onClick={() => send("ahora")}
            className="flex items-center gap-1.5 h-8 px-3 rounded-l bg-[#8e61e3] text-white hover:opacity-90 disabled:opacity-50"
          >
            <Icon name="icon-send" size={12} />
            Enviar
          </button>
          <button
            type="button"
            disabled={isSending.value}
            onClick={() => send("cola")}
            className="flex items-center gap-1 h-8 px-2.5 rounded-r bg-[#6f4bb8] text-white hover:opacity-90 disabled:opacity-50"
            style={{ borderLeft: "1px solid #5a3d96" }}
          >
            <Icon name="icon-history" size={12} />
            A la cola
          </button>
        </div>
      </div>
      {errorMessage.value && <div className="text-[11px] text-[#f87171]">{errorMessage.value}</div>}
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
        className="box-border flex flex-col gap-3 w-full max-h-[90vh] overflow-y-auto p-4 rounded-xl bg-[#0a0a0a] text-white text-[12px] font-mono shadow-2xl"
        style={{ maxWidth: RECORDING_MODAL_MAX_WIDTH_PX, border: "1px solid #262626" }}
      >
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "w-2.5 h-2.5 rounded-full",
              recordingState.status === "error" ? "bg-[#f87171]" : "bg-[#8e61e3]",
            )}
          />
          <span className="font-medium">
            {recordingState.status === "uploading"
              ? "Guardando la grabación…"
              : recordingState.status === "error"
                ? "No se pudo guardar"
                : "Grabación lista"}
          </span>
          {recordingState.status !== "uploading" && (
            <button
              type="button"
              aria-label="Cerrar"
              onClick={dismissScreenRecording}
              className="flex items-center justify-center w-7 h-7 ml-auto rounded text-[#999] hover:text-white hover:bg-[#1e1e1e]"
            >
              <Icon name="icon-close" size={13} />
            </button>
          )}
        </div>
        {recordingState.status === "uploading" && (
          <div className="lens-shimmer-text text-[12px]">
            Subiendo el video y sacando fotogramas para Claude…
          </div>
        )}
        {recordingState.status === "error" && (
          <div className="text-[12px] text-[#f87171]">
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
