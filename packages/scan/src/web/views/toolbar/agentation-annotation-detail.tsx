import { useSignal } from "@preact/signals";
import { Icon } from "~web/components/icon";
import { COPY_FEEDBACK_DURATION_MS } from "~web/constants";
import {
  type AgentationAnnotation,
  deleteAnnotation,
  isCompletedAnnotation,
  updateAnnotationStatus,
} from "~web/utils/agentation-server";
import {
  AFTER_CAPTURE_ATTRIBUTE,
  BEFORE_CAPTURE_ATTRIBUTE,
  EDITOR_ORIGIN,
  MEGA_CONTEXT_ATTRIBUTE,
  ORIGIN_ATTRIBUTE,
  PAGE_EDITS_ATTRIBUTE,
  RESOLUTION_DIFF_ATTRIBUTE,
  RESOLUTION_SUMMARY_ATTRIBUTE,
} from "~web/utils/enrich-annotation";
import { formatAnnotationDetail } from "~web/utils/format-annotation-detail";
import { cn } from "~web/utils/helpers";
import { MOCKUP_TYPE, MOCKUP_TYPE_ATTRIBUTE } from "~web/utils/mockup-modes";
import { openOutputPreview } from "~web/utils/open-output-preview";
import { AnnotationThread } from "./annotation-thread";
import { MockupResultSection } from "./mockup-result-section";
import { RecordingSection } from "./recording-section";
import { RequirementAssistantPanel } from "./requirement-assistant-panel";

interface AnnotationDetailProps {
  annotation: AgentationAnnotation;
  statusLabel: string;
  statusColor: string;
  onOpenInPage: () => void;
  onBack: () => void;
}

interface DetailActionProps {
  icon: string;
  label: string;
  onClick: () => void;
  isDanger?: boolean;
}

interface CaptureFigureProps {
  label: string;
  capture?: string;
}

const MEGA_CONTEXT_MAX_HEIGHT_PX = 180;
const DIFF_MAX_HEIGHT_PX = 220;

const getDiffLineColor = (diffLine: string) => {
  if (diffLine.startsWith("+++") || diffLine.startsWith("---")) return "#666";
  if (diffLine.startsWith("+")) return "#7ee2b8";
  if (diffLine.startsWith("-")) return "#f87171";
  if (diffLine.startsWith("@@")) return "#8e61e3";
  return "#999";
};

const CaptureFigure = ({ label, capture }: CaptureFigureProps) => (
  <figure className="flex flex-col gap-1 m-0 min-w-0">
    <figcaption className="text-[10.5px] text-[#666]">{label}</figcaption>
    <div
      className="flex items-center justify-center min-h-[56px] rounded bg-[#141414] overflow-hidden"
      style={{ border: "1px solid #222" }}
    >
      {capture ? (
        <img src={capture} alt={label} className="block w-full h-auto" />
      ) : (
        <span className="text-[10.5px] text-[#555]">sin captura</span>
      )}
    </div>
  </figure>
);

const formatCreatedAt = (annotation: AgentationAnnotation) => {
  const createdTime =
    annotation.timestamp ?? (annotation.createdAt ? Date.parse(annotation.createdAt) : Number.NaN);
  return Number.isNaN(createdTime)
    ? "—"
    : new Date(createdTime).toLocaleString("es", { dateStyle: "medium", timeStyle: "short" });
};

const formatPagePath = (annotation: AgentationAnnotation) => {
  if (!annotation.url) return "—";
  try {
    return new URL(annotation.url).pathname;
  } catch {
    return annotation.url;
  }
};

const DetailAction = ({ icon, label, onClick, isDanger }: DetailActionProps) => (
  <button
    type="button"
    onClick={onClick}
    className={cn(
      "flex items-center gap-1.5 h-7 px-2 rounded bg-[#141414] transition-colors",
      isDanger
        ? "text-[#f87171] hover:bg-[#2a1414]"
        : "text-[#ccc] hover:text-white hover:bg-[#1e1e1e]",
    )}
    style={{ border: "1px solid #222" }}
  >
    <Icon name={icon} size={12} />
    {label}
  </button>
);

export const AnnotationDetail = (props: AnnotationDetailProps) => {
  const feedback = useSignal<string | null>(null);
  const acceptedComment = useSignal<string | null>(null);
  const { annotation } = props;
  const megaContext = annotation.attributes?.[MEGA_CONTEXT_ATTRIBUTE];
  const resolutionSummary = annotation.attributes?.[RESOLUTION_SUMMARY_ATTRIBUTE];
  const resolutionDiff = annotation.attributes?.[RESOLUTION_DIFF_ATTRIBUTE];
  const beforeCapture = annotation.attributes?.[BEFORE_CAPTURE_ATTRIBUTE];
  const afterCapture = annotation.attributes?.[AFTER_CAPTURE_ATTRIBUTE];
  const pageEdits = annotation.attributes?.[PAGE_EDITS_ATTRIBUTE];
  const isFromEditor = annotation.attributes?.[ORIGIN_ATTRIBUTE] === EDITOR_ORIGIN;
  const isCompleted = isCompletedAnnotation(annotation);
  const isMockupRequest = annotation.attributes?.[MOCKUP_TYPE_ATTRIBUTE] === MOCKUP_TYPE;

  const showFeedback = (message: string) => {
    feedback.value = message;
    window.setTimeout(() => {
      feedback.value = null;
    }, COPY_FEEDBACK_DURATION_MS * 2);
  };

  const runServerAction = (
    action: Promise<unknown>,
    successMessage: string,
    shouldGoBack = false,
  ) => {
    action.then(
      () => {
        showFeedback(successMessage);
        if (shouldGoBack) props.onBack();
      },
      () => showFeedback("No se pudo conectar con el servidor"),
    );
  };

  return (
    <div className="flex flex-col gap-3 p-2.5 text-[12px]">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={props.onBack}
          className="flex items-center gap-1 h-6 px-1.5 -ml-1.5 rounded text-[#999] hover:text-white hover:bg-[#1e1e1e]"
        >
          <Icon name="icon-chevron-right" size={12} className="rotate-180" />
          Historial
        </button>
        <span
          className="flex items-center gap-1.5 text-[11px]"
          style={{ color: props.statusColor }}
        >
          <span className="w-1.5 h-1.5 rounded-full" style={{ background: props.statusColor }} />
          {props.statusLabel}
        </span>
      </div>

      <div className="whitespace-pre-wrap break-words text-[13px] leading-5 text-white">
        {acceptedComment.value ?? (annotation.comment || "(sin comentario)")}
      </div>

      <RecordingSection annotation={annotation} />

      {isMockupRequest && <MockupResultSection annotation={annotation} />}

      {!isCompleted && !isMockupRequest && (
        <RequirementAssistantPanel
          annotation={annotation}
          onAccepted={(comment) => {
            acceptedComment.value = comment;
            showFeedback("Requerimiento actualizado");
          }}
        />
      )}

      <AnnotationThread annotation={annotation} />

      <dl className="grid grid-cols-[64px_1fr] gap-x-2 gap-y-1 text-[11px]">
        <dt className="text-[#666]">Elemento</dt>
        <dd className="m-0 break-words text-[#ccc]">{annotation.element ?? "—"}</dd>
        <dt className="text-[#666]">Ruta</dt>
        <dd className="m-0 break-all text-[#8e61e3]">{annotation.elementPath ?? "—"}</dd>
        <dt className="text-[#666]">Página</dt>
        <dd className="m-0 break-all text-[#ccc]">{formatPagePath(annotation)}</dd>
        <dt className="text-[#666]">Creada</dt>
        <dd className="m-0 text-[#ccc]">{formatCreatedAt(annotation)}</dd>
      </dl>

      {pageEdits && (
        <div className="flex flex-col gap-1">
          <div className="text-[11px] text-[#b8a2f0]">Cambios diseñados en la página</div>
          <pre
            className="m-0 p-2 overflow-auto rounded bg-[#141414] text-[10.5px] leading-4 text-[#ddd] whitespace-pre-wrap break-words"
            style={{ border: "1px solid #222" }}
          >
            {pageEdits}
          </pre>
        </div>
      )}

      {resolutionSummary && (
        <div className="flex flex-col gap-1">
          <div className="text-[11px] text-[#7ee2b8]">Respuesta de la sesión</div>
          <div className="whitespace-pre-wrap break-words text-[12px] leading-5 text-[#ddd]">
            {resolutionSummary}
          </div>
        </div>
      )}

      {resolutionDiff && (
        <div className="flex flex-col gap-1">
          <div className="text-[11px] text-[#999]">Cambios en el código</div>
          <pre
            className="m-0 p-2 overflow-auto rounded bg-[#141414] text-[10.5px] leading-4"
            style={{ maxHeight: DIFF_MAX_HEIGHT_PX, border: "1px solid #222" }}
          >
            {resolutionDiff.split("\n").map((diffLine, lineIndex) => (
              <div key={lineIndex} style={{ color: getDiffLineColor(diffLine) }}>
                {diffLine || " "}
              </div>
            ))}
          </pre>
        </div>
      )}

      {(beforeCapture || afterCapture) && (
        <div className="grid grid-cols-2 gap-2">
          <CaptureFigure label={isFromEditor ? "Diseñado" : "Antes"} capture={beforeCapture} />
          <CaptureFigure label={isFromEditor ? "En el código" : "Después"} capture={afterCapture} />
        </div>
      )}

      {megaContext && (
        <div className="flex flex-col gap-1">
          <div className="text-[11px] text-[#b8a2f0]">✦ Contexto de react-scan</div>
          <pre
            className="m-0 p-2 overflow-auto rounded bg-[#141414] text-[10.5px] leading-4 text-[#bbb] whitespace-pre-wrap break-words"
            style={{ maxHeight: MEGA_CONTEXT_MAX_HEIGHT_PX, border: "1px solid #222" }}
          >
            {megaContext}
          </pre>
        </div>
      )}

      <div className="flex flex-wrap gap-1.5">
        <DetailAction
          icon="icon-external-link"
          label="Abrir en la página"
          onClick={props.onOpenInPage}
        />
        {isCompleted ? (
          <DetailAction
            icon="icon-replay"
            label="Reabrir"
            onClick={() =>
              runServerAction(updateAnnotationStatus(annotation, "pending"), "Reabierta")
            }
          />
        ) : (
          <>
            <DetailAction
              icon="icon-check"
              label="Resolver"
              onClick={() =>
                runServerAction(
                  updateAnnotationStatus(annotation, "resolved"),
                  "Marcada como resuelta",
                )
              }
            />
            <DetailAction
              icon="icon-close"
              label="Descartar"
              onClick={() =>
                runServerAction(updateAnnotationStatus(annotation, "dismissed"), "Descartada")
              }
            />
          </>
        )}
        <DetailAction
          icon="icon-eye"
          label="Vista previa"
          onClick={() =>
            openOutputPreview({
              ...annotation,
              comment: acceptedComment.value ?? annotation.comment,
            })
          }
        />
        <DetailAction
          icon="icon-copy"
          label="Copiar"
          onClick={() =>
            navigator.clipboard.writeText(formatAnnotationDetail(annotation, acceptedComment.value ?? undefined)).then(
              () => showFeedback("Copiada"),
              () => showFeedback("No se pudo copiar"),
            )
          }
        />
        <DetailAction
          icon="icon-trash"
          label="Eliminar"
          isDanger
          onClick={() => runServerAction(deleteAnnotation(annotation), "Eliminada", true)}
        />
      </div>

      {feedback.value && <div className="text-[11px] text-[#b8a2f0]">{feedback.value}</div>}
    </div>
  );
};
