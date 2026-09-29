import { useEffect, useRef } from "preact/hooks";
import { createPortal } from "preact/compat";
import { Icon } from "~web/components/icon";
import {
  OUTPUT_PREVIEW_Z_INDEX,
  REACT_SCAN_ROOT_ID,
  THREAD_COMPOSER_MAX_HEIGHT_PX,
  THREAD_MODAL_MAX_WIDTH_PX,
} from "~web/constants";
import { signalThreadModalAnnotationId } from "~web/state";
import {
  type AgentationAnnotation,
  isCompletedAnnotation,
  readQuestionOptions,
} from "~web/utils/agentation-server";
import { signalAgentationStatusAnnotations } from "~web/utils/agentation-status";
import { getWorkState } from "~web/utils/agentation-work-state";
import { BEFORE_CAPTURE_ATTRIBUTE } from "~web/utils/enrich-annotation";
import { DotMatrixCheck } from "./dot-matrix-check";
import { DotMatrixLoader } from "./dot-matrix-loader";
import { ThreadThinking } from "./thread-thinking";
import {
  QuestionOptions,
  readResponseSeconds,
  readThreadAgentName,
  ThreadBubble,
  useThreadReply,
} from "./thread-parts";

interface ThreadDialogProps {
  annotation: AgentationAnnotation;
}

const closeThreadModal = () => {
  signalThreadModalAnnotationId.value = null;
};

const StatusChip = ({ annotation }: ThreadDialogProps) => {
  const workState = getWorkState(annotation, signalAgentationStatusAnnotations.value);
  const chipStyle = { padding: "2px 8px", borderRadius: "999px", border: "1px solid #2a2a2a" };
  if (isCompletedAnnotation(annotation) && annotation.status === "resolved") {
    return (
      <span className="flex items-center gap-1.5 text-[10.5px] text-[#7ee2b8]" style={chipStyle}>
        <DotMatrixCheck />
        Hecho
      </span>
    );
  }
  if (workState?.kind === "working") {
    return (
      <span className="flex items-center gap-1.5 text-[10.5px] text-[#cdb8ff]" style={chipStyle}>
        <DotMatrixLoader size={12} dotSize={2.4} animated />
        Trabajando
      </span>
    );
  }
  if (workState?.kind === "queued") {
    return (
      <span className="flex items-center gap-1.5 text-[10.5px] text-[#bbb]" style={chipStyle}>
        <Icon name="icon-history" size={11} />
        En cola #{workState.queuePosition}
      </span>
    );
  }
  return (
    <span className="text-[10.5px] text-[#777]" style={chipStyle}>
      {annotation.attributes?.destino ? "Esperando a la sesión" : "Sin enviar"}
    </span>
  );
};

const ThreadDialog = ({ annotation }: ThreadDialogProps) => {
  const { draft, errorMessage, thread, unsyncedMessages, send } = useThreadReply(annotation);
  const agentName = readThreadAgentName(annotation);
  const responseSecondsById = readResponseSeconds(annotation);
  const refMessages = useRef<HTMLDivElement>(null);
  const refComposer = useRef<HTMLTextAreaElement>(null);
  const capture = annotation.attributes?.[BEFORE_CAPTURE_ATTRIBUTE];
  const workState = getWorkState(annotation, signalAgentationStatusAnnotations.value);
  const scrollKey = `${thread.length}-${unsyncedMessages.length}-${annotation.attributes?.actividad ?? ""}-${workState?.kind ?? ""}`;
  const hasContent = thread.length > 0 || unsyncedMessages.length > 0 || Boolean(workState);

  useEffect(() => {
    refComposer.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      closeThreadModal();
    };
    document.addEventListener("keydown", handleKeyDown, true);
    return () => document.removeEventListener("keydown", handleKeyDown, true);
  }, []);

  useEffect(() => {
    const messagesElement = refMessages.current;
    if (messagesElement) messagesElement.scrollTop = messagesElement.scrollHeight;
  }, [scrollKey]);

  const resizeComposer = () => {
    const composer = refComposer.current;
    if (!composer) return;
    composer.style.height = "auto";
    composer.style.height = `${Math.min(composer.scrollHeight, THREAD_COMPOSER_MAX_HEIGHT_PX)}px`;
  };

  const sendAndReset = () => {
    send();
    requestAnimationFrame(resizeComposer);
  };

  return (
    <div
      className="fixed inset-0 flex items-center justify-center p-4 bg-black/60"
      style={{ zIndex: OUTPUT_PREVIEW_Z_INDEX }}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) closeThreadModal();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Conversación con Claude"
        className="box-border flex flex-col w-full h-[82vh] overflow-hidden rounded-xl bg-[#0a0a0a] text-white text-[12px] font-mono shadow-2xl"
        style={{ maxWidth: THREAD_MODAL_MAX_WIDTH_PX, border: "1px solid #262626" }}
      >
        <div
          className="box-border flex items-start gap-3"
          style={{ padding: "14px 18px", borderBottom: "1px solid #1f1f1f" }}
        >
          {capture && (
            <img
              src={capture}
              alt=""
              className="w-14 h-11 shrink-0 rounded-md object-cover"
              style={{ border: "1px solid #242424", background: "#fff" }}
            />
          )}
          <div className="flex flex-col gap-1 flex-1 min-w-0">
            <div className="flex items-center gap-2 text-[11px] text-[#888]">
              <span className="text-[#b8a2f0]">{agentName}</span>
              <StatusChip annotation={annotation} />
            </div>
            <div className="text-[13px] leading-5 text-white line-clamp-2 break-words">
              {annotation.comment || "(sin comentario)"}
            </div>
            <div className="truncate text-[10.5px] text-[#555]">
              {annotation.element ?? annotation.elementPath}
            </div>
          </div>
          <button
            type="button"
            aria-label="Cerrar"
            onClick={closeThreadModal}
            className="flex items-center justify-center w-8 h-8 shrink-0 rounded-md text-[#999] hover:text-white hover:bg-[#1a1a1a]"
          >
            <Icon name="icon-close" size={13} />
          </button>
        </div>

        <div
          ref={refMessages}
          className="box-border flex flex-col gap-4 flex-1 min-h-0 overflow-y-auto overflow-x-hidden"
          style={{ padding: "20px 18px" }}
        >
          {hasContent ? (
            <>
              {thread.map((message) => (
                <ThreadBubble
                  key={message.id}
                  message={message}
                  agentName={agentName}
                  responseSeconds={responseSecondsById.get(message.id)}
                  isLarge
                />
              ))}
              {unsyncedMessages.map((pendingMessage) => (
                <ThreadBubble
                  key={`pendiente-${pendingMessage.timestamp}`}
                  message={{ role: "human", ...pendingMessage }}
                  agentName={agentName}
                  isSending
                  isLarge
                />
              ))}
              {unsyncedMessages.length === 0 && readQuestionOptions(annotation).length > 0 && (
                <QuestionOptions options={readQuestionOptions(annotation)} onChoose={(option) => send(option)} />
              )}
              <ThreadThinking annotation={annotation} />
            </>
          ) : (
            <div className="m-auto max-w-[320px] text-center text-[12px] leading-5 text-[#666]">
              Todavía no hay mensajes. Escribe abajo y la sesión que trabajó esta anotación lo
              recibe enseguida.
            </div>
          )}
        </div>

        <div
          className="box-border"
          style={{ padding: "12px 18px 16px", borderTop: "1px solid #1f1f1f" }}
        >
          <div
            className="box-border flex items-end gap-2 focus-within:border-[#8e61e3]"
            style={{
              padding: "8px 8px 8px 14px",
              borderRadius: "18px",
              background: "#141414",
              border: "1px solid #2a2a2a",
            }}
          >
            <textarea
              ref={refComposer}
              value={draft.value}
              onInput={(event) => {
                draft.value = event.currentTarget.value;
                resizeComposer();
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  sendAndReset();
                }
              }}
              rows={1}
              placeholder="Escríbele a Claude…"
              className="box-border flex-1 min-w-0 bg-transparent text-[13px] leading-[21px] text-white resize-none outline-none border-0"
              style={{ padding: "5px 0", maxHeight: THREAD_COMPOSER_MAX_HEIGHT_PX }}
            />
            <button
              type="button"
              aria-label="Enviar"
              disabled={!draft.value.trim()}
              onClick={sendAndReset}
              className="flex items-center justify-center w-8 h-8 shrink-0 rounded-full bg-[#8e61e3] text-white transition-opacity hover:opacity-90 disabled:opacity-30 disabled:cursor-default"
            >
              <Icon name="icon-send" size={13} />
            </button>
          </div>
          <div className="flex items-center gap-2 mt-2 text-[10.5px] text-[#555]">
            <span>Enter para enviar · Shift+Enter para salto de línea · Esc para cerrar</span>
            {errorMessage.value && (
              <span className="ml-auto text-[#f87171]">{errorMessage.value}</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const ThreadModal = () => {
  const shadowRoot = document.getElementById(REACT_SCAN_ROOT_ID)?.shadowRoot;
  const annotationId = signalThreadModalAnnotationId.value;
  const annotation = annotationId
    ? signalAgentationStatusAnnotations.value.find((candidate) => candidate.id === annotationId)
    : undefined;
  if (!shadowRoot || !annotation) return null;
  return createPortal(<ThreadDialog annotation={annotation} />, shadowRoot);
};
