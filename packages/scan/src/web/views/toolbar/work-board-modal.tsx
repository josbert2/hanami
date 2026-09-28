import { useEffect } from "preact/hooks";
import { createPortal } from "preact/compat";
import { Icon } from "~web/components/icon";
import {
  OUTPUT_PREVIEW_Z_INDEX,
  REACT_SCAN_ROOT_ID,
  WORK_BOARD_DONE_LIMIT,
  WORK_BOARD_MAX_WIDTH_PX,
} from "~web/constants";
import { signalIsAgentationHistoryOpen, signalIsWorkBoardOpen } from "~web/state";
import { type AgentationAnnotation, isCompletedAnnotation } from "~web/utils/agentation-server";
import { signalAgentationStatusAnnotations } from "~web/utils/agentation-status";
import { getWorkState, readUpdatedTime } from "~web/utils/agentation-work-state";
import { BEFORE_CAPTURE_ATTRIBUTE, RESOLUTION_SUMMARY_ATTRIBUTE } from "~web/utils/enrich-annotation";
import { MOCKUP_LINK_ATTRIBUTE, MOCKUP_TYPE, MOCKUP_TYPE_ATTRIBUTE } from "~web/utils/mockup-modes";
import { DotMatrixCheck } from "./dot-matrix-check";
import { DotMatrixLoader } from "./dot-matrix-loader";
import { getDestinationLabel } from "./agentation-send-bar";
import { setAnnotationActive } from "./index";

interface BoardColumn {
  title: string;
  emptyText: string;
  annotations: Array<AgentationAnnotation>;
  kind: "working" | "queued" | "done";
}

interface WorkCardProps {
  annotation: AgentationAnnotation;
  kind: BoardColumn["kind"];
  queuePosition?: number;
}

const closeBoard = () => {
  signalIsWorkBoardOpen.value = false;
};

const openHistory = () => {
  closeBoard();
  setAnnotationActive(true);
  signalIsAgentationHistoryOpen.value = true;
};

const formatTime = (annotation: AgentationAnnotation) => {
  const sentAt = Date.parse(annotation.attributes?.enviadoEn ?? annotation.createdAt ?? "");
  return Number.isNaN(sentAt)
    ? ""
    : new Date(sentAt).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" });
};

const WorkCard = ({ annotation, kind, queuePosition }: WorkCardProps) => {
  const capture = annotation.attributes?.[BEFORE_CAPTURE_ATTRIBUTE];
  const sessionName =
    annotation.attributes?.tomadoPor ??
    (annotation.attributes?.destino ? getDestinationLabel(annotation.attributes.destino) : null);
  const summary = annotation.attributes?.[RESOLUTION_SUMMARY_ATTRIBUTE];
  const mockupLink = annotation.attributes?.[MOCKUP_LINK_ATTRIBUTE];
  const isMockup = annotation.attributes?.[MOCKUP_TYPE_ATTRIBUTE] === MOCKUP_TYPE;
  return (
    <article
      className="flex flex-col gap-2 p-3 rounded-lg bg-[#141414]"
      style={{ border: `1px solid ${kind === "working" ? "#3a2a5c" : "#222"}` }}
    >
      {capture && (
        <div className="flex items-center justify-center max-h-[120px] overflow-hidden rounded bg-[#0d0d0d]">
          <img src={capture} alt="" className="block w-full h-auto" />
        </div>
      )}
      <div className="flex items-center gap-2 text-[10.5px] text-[#888]">
        {kind === "queued" && queuePosition ? (
          <span className="px-1.5 rounded bg-[#1e1e1e] text-[#ccc]">#{queuePosition}</span>
        ) : null}
        {isMockup && (
          <span className="px-1.5 rounded bg-[#8e61e3]/20 text-[#cdb8ff]">Mockup</span>
        )}
        {sessionName && <span className="truncate text-[#b8a2f0]">{sessionName}</span>}
        <span className="ml-auto shrink-0">{formatTime(annotation)}</span>
      </div>
      <p className="m-0 text-[12.5px] leading-5 text-white line-clamp-4 break-words">
        {annotation.comment || "(sin comentario)"}
      </p>
      <p className="m-0 truncate text-[10.5px] text-[#666]">
        {annotation.element ?? annotation.elementPath ?? ""}
      </p>
      {kind === "done" && summary && (
        <p className="m-0 text-[11px] leading-4 text-[#7ee2b8] line-clamp-3">{summary}</p>
      )}
      {mockupLink && (
        <a
          href={mockupLink}
          target="_blank"
          rel="noopener noreferrer"
          className="self-start text-[11px] text-[#b8a2f0] no-underline hover:text-[#cdb8ff]"
        >
          Abrir mockup
        </a>
      )}
    </article>
  );
};

const ColumnIcon = ({ kind }: { kind: BoardColumn["kind"] }) => {
  if (kind === "done") return <DotMatrixCheck />;
  if (kind === "queued") return <Icon name="icon-history" size={14} className="text-[#999]" />;
  return <DotMatrixLoader size={16} dotSize={3} animated />;
};

const WorkBoardDialog = () => {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      closeBoard();
    };
    document.addEventListener("keydown", handleKeyDown, true);
    return () => document.removeEventListener("keydown", handleKeyDown, true);
  }, []);

  const annotations = signalAgentationStatusAnnotations.value;
  const workItems = annotations.map((annotation) => ({
    annotation,
    workState: getWorkState(annotation, annotations),
  }));
  const queuedItems = workItems
    .filter(({ workState }) => workState?.kind === "queued")
    .sort((first, second) => (first.workState?.queuePosition ?? 0) - (second.workState?.queuePosition ?? 0));
  const columns: Array<BoardColumn> = [
    {
      title: "En cola",
      emptyText: "No hay nada esperando.",
      kind: "queued",
      annotations: queuedItems.map(({ annotation }) => annotation),
    },
    {
      title: "Trabajando",
      emptyText: "Ninguna sesión está trabajando ahora.",
      kind: "working",
      annotations: workItems
        .filter(({ workState }) => workState?.kind === "working")
        .map(({ annotation }) => annotation),
    },
    {
      title: "Hechas",
      emptyText: "Todavía no se terminó ninguna.",
      kind: "done",
      annotations: annotations
        .filter((annotation) => isCompletedAnnotation(annotation) && annotation.status === "resolved")
        .sort((first, second) => readUpdatedTime(second) - readUpdatedTime(first))
        .slice(0, WORK_BOARD_DONE_LIMIT),
    },
  ];


  return (
    <div
      className="fixed inset-0 flex items-center justify-center p-4 bg-black/60"
      style={{ zIndex: OUTPUT_PREVIEW_Z_INDEX }}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) closeBoard();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Panel de trabajo"
        className="flex flex-col w-full max-h-[85vh] rounded-lg bg-[#0a0a0a] text-white text-[12px] font-mono shadow-2xl"
        style={{ maxWidth: WORK_BOARD_MAX_WIDTH_PX, border: "1px solid #2a2a2a" }}
      >
        <div className="flex items-center gap-2 px-4 py-3" style={{ borderBottom: "1px solid #222" }}>
          <span className="font-medium">Panel de trabajo</span>
          <span className="text-[11px] text-[#777]">lo que están haciendo tus sesiones en esta página</span>
          <button
            type="button"
            onClick={openHistory}
            className="h-7 px-2.5 ml-auto rounded text-[11px] text-[#b8a2f0] hover:bg-[#1e1e1e]"
          >
            Abrir historial
          </button>
          <button
            type="button"
            aria-label="Cerrar"
            onClick={closeBoard}
            className="flex items-center justify-center w-7 h-7 rounded text-[#999] hover:text-white hover:bg-[#1e1e1e]"
          >
            <Icon name="icon-close" size={13} />
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-4 overflow-y-auto">
          {columns.map((column) => (
            <section key={column.kind} className="flex flex-col gap-2 min-w-0">
              <h2 className="flex items-center gap-2 m-0 text-[12px] font-medium text-[#ccc]">
                <ColumnIcon kind={column.kind} />
                {column.title}
                <span className="text-[11px] text-[#666]">{column.annotations.length}</span>
              </h2>
              {column.annotations.length ? (
                column.annotations.map((annotation, columnIndex) => (
                  <WorkCard
                    key={annotation.id}
                    annotation={annotation}
                    kind={column.kind}
                    queuePosition={column.kind === "queued" ? columnIndex + 1 : undefined}
                  />
                ))
              ) : (
                <div
                  className="p-4 rounded-lg text-[11px] text-[#666]"
                  style={{ border: "1px dashed #222" }}
                >
                  {column.emptyText}
                </div>
              )}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
};

export const WorkBoardModal = () => {
  const shadowRoot = document.getElementById(REACT_SCAN_ROOT_ID)?.shadowRoot;
  if (!shadowRoot || !signalIsWorkBoardOpen.value) return null;
  return createPortal(<WorkBoardDialog />, shadowRoot);
};
