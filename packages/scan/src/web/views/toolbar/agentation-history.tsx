import { useSignal } from "@preact/signals";
import { useEffect, useRef } from "preact/hooks";
import {
  AGENTATION_HISTORY_MAX_HEIGHT_PX,
  AGENTATION_RECENTLY_DONE_MS,
  AGENTATION_OPEN_AFTER_SCROLL_MS,
  AGENTATION_REVEAL_FLASH_MS,
} from "~web/constants";
import { openAgentationMarker } from "~web/utils/agentation-bridge";
import { playEventSound } from "~web/utils/agentation-sounds";
import { findAnnotatedElement } from "~web/utils/find-annotated-element";
import { flashElement } from "~web/utils/flash-element";
import { AnnotationDetail } from "./agentation-annotation-detail";
import {
  getWorkState,
  isRecentlyCompleted,
  readUpdatedTime,
} from "~web/utils/agentation-work-state";
import { DotMatrixCheck } from "./dot-matrix-check";
import { DotMatrixLoader } from "./dot-matrix-loader";
import { AgentationSendBar, SelectionCheckbox, getDestinationLabel } from "./agentation-send-bar";
import {
  type AgentationAnnotation,
  ANY_AGENT,
  type ClaudeAgent,
  type DeliveryMode,
  isCompletedAnnotation,
  sendAnnotationsToAgent,
} from "~web/utils/agentation-server";
import { cn } from "~web/utils/helpers";
import { DEFAULT_PRIORITY, getPriorityOption, readLabels, readPriority } from "~web/utils/annotation-priority";
import { MOCKUP_TYPE, MOCKUP_TYPE_ATTRIBUTE } from "~web/utils/mockup-modes";

const AnnotationTagBadges = ({ annotation }: { annotation: AgentationAnnotation }) => {
  const priority = readPriority(annotation);
  const priorityOption = getPriorityOption(priority);
  return (
    <>
      {priority !== DEFAULT_PRIORITY && (
        <span
          className="shrink-0 px-1.5 rounded text-[10px] leading-4"
          style={{ color: priorityOption.color, background: `${priorityOption.color}26` }}
        >
          {priorityOption.label}
        </span>
      )}
      {readLabels(annotation).map((label) => (
        <span key={label} className="shrink-0 px-1.5 rounded bg-[#1e1e1e] text-[10px] leading-4 text-[#aaa]">
          {label}
        </span>
      ))}
    </>
  );
};

const hasNoOpenSession = (destination: string, agents: Array<ClaudeAgent>) =>
  destination !== ANY_AGENT && !agents.some((agent) => agent.name === destination && agent.isAlive);

interface AgentationHistoryProps {
  annotations: Array<AgentationAnnotation>;
  agents: Array<ClaudeAgent>;
  isServerAvailable: boolean;
}

interface HistoryTab {
  id: HistoryTabId;
  label: string;
}

type HistoryTabId = "pending" | "completed";

const HISTORY_TABS: Array<HistoryTab> = [
  { id: "pending", label: "Pendientes" },
  { id: "completed", label: "Completadas" },
];

const STATUS_LABELS: Record<string, string> = {
  pending: "Pendiente",
  acknowledged: "En curso",
  resolved: "Resuelta",
  dismissed: "Descartada",
};

const STATUS_COLORS: Record<string, string> = {
  pending: "#f5a524",
  acknowledged: "#8e61e3",
  resolved: "#3ecf8e",
  dismissed: "#666",
};

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

const formatRelativeTime = (annotation: AgentationAnnotation) => {
  const createdTime =
    annotation.timestamp ?? (annotation.createdAt ? Date.parse(annotation.createdAt) : Number.NaN);
  if (Number.isNaN(createdTime)) return "";
  const elapsed = Date.now() - createdTime;
  if (elapsed < MINUTE_MS) return "recién";
  if (elapsed < HOUR_MS) return `hace ${Math.round(elapsed / MINUTE_MS)} min`;
  return `hace ${Math.round(elapsed / HOUR_MS)} h`;
};

const getOccurrenceIndex = (
  annotation: AgentationAnnotation,
  annotations: Array<AgentationAnnotation>,
) =>
  annotations
    .filter(
      (candidate) => candidate.element === annotation.element && !isCompletedAnnotation(candidate),
    )
    .findIndex((candidate) => candidate.id === annotation.id);

const openAnnotation = (
  annotation: AgentationAnnotation,
  annotations: Array<AgentationAnnotation>,
) => {
  const annotatedElement = findAnnotatedElement(annotation);
  annotatedElement?.scrollIntoView({ behavior: "smooth", block: "center" });
  window.setTimeout(() => {
    const didOpenMarker =
      !isCompletedAnnotation(annotation) &&
      openAgentationMarker(
        annotation.element ?? "",
        Math.max(0, getOccurrenceIndex(annotation, annotations)),
      );
    if (didOpenMarker || !annotatedElement) return;
    flashElement(annotatedElement, "#8e61e3", AGENTATION_REVEAL_FLASH_MS);
  }, AGENTATION_OPEN_AFTER_SCROLL_MS);
};

interface DoneProgressProps {
  agentName?: string;
  completedAt: number;
  onExpire: () => void;
}

interface WorkingBadgeProps {
  agentName?: string;
}

interface QueuedBadgeProps {
  agentName?: string;
  position: number;
}

const QueuedBadge = ({ agentName, position }: QueuedBadgeProps) => (
  <span className="flex items-center gap-1.5 h-6 px-2 rounded bg-[#1e1e1e] text-[#999] leading-none">
    <span className="flex gap-[2px]" aria-hidden="true">
      <span className="w-[2px] h-[2px] bg-current opacity-80" />
      <span className="w-[2px] h-[2px] bg-current opacity-55" />
      <span className="w-[2px] h-[2px] bg-current opacity-30" />
    </span>
    en cola #{position}
    {agentName ? ` · ${agentName}` : ""}
  </span>
);

const WorkingBadge = ({ agentName }: WorkingBadgeProps) => (
  <span className="flex items-center gap-2 h-6 pl-1.5 pr-2 rounded bg-[#8e61e3]/12 text-[#cdb8ff] leading-none">
    <DotMatrixLoader />
    trabajando{agentName ? ` · ${agentName}` : ""}
  </span>
);

// Toast-style countdown: the bar drains over the time left before the item moves to "Completadas".
const DoneProgress = ({ agentName, completedAt, onExpire }: DoneProgressProps) => {
  const refFill = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const elapsedMs = Math.max(0, Date.now() - completedAt);
    const remainingMs = Math.max(0, AGENTATION_RECENTLY_DONE_MS - elapsedMs);
    const countdown = refFill.current?.animate(
      [
        { transform: `scaleX(${remainingMs / AGENTATION_RECENTLY_DONE_MS})` },
        { transform: "scaleX(0)" },
      ],
      { duration: remainingMs, easing: "linear", fill: "forwards" },
    );
    const expireTimeoutId = window.setTimeout(onExpire, remainingMs);
    return () => {
      countdown?.cancel();
      window.clearTimeout(expireTimeoutId);
    };
  }, [completedAt]);

  return (
    <span className="flex items-center gap-2 w-full">
      <DotMatrixCheck />
      <span className="shrink-0 text-[#7ee2b8]">hecho{agentName ? ` · ${agentName}` : ""}</span>
      <span className="relative flex-1 h-[3px] overflow-hidden rounded-full bg-[#3ecf8e]/15">
        <span
          ref={refFill}
          className="absolute inset-0 rounded-full bg-[#3ecf8e]"
          style={{ transformOrigin: "left center" }}
        />
      </span>
    </span>
  );
};

const DoneBadge = ({ agentName }: WorkingBadgeProps) => (
  <span className="flex items-center gap-2 text-[#7ee2b8]">
    <DotMatrixCheck />
    hecho{agentName ? ` · ${agentName}` : ""}
  </span>
);

export const AgentationHistory = ({
  annotations,
  agents,
  isServerAvailable,
}: AgentationHistoryProps) => {
  const activeTab = useSignal<HistoryTabId>("pending");
  const selectedAnnotationId = useSignal<string | null>(null);
  const checkedAnnotationIds = useSignal<Array<string>>([]);
  const expiredDoneTick = useSignal(0);
  // Reading the tick re-filters the list the moment a done countdown ends.
  void expiredDoneTick.value;
  const selectedAnnotation = annotations.find(
    (annotation) => annotation.id === selectedAnnotationId.value,
  );
  const pendingAnnotations = annotations.filter((annotation) => !isCompletedAnnotation(annotation));
  const recentlyDoneAnnotations = annotations.filter(isRecentlyCompleted);
  const completedAnnotations = annotations.filter(isCompletedAnnotation);
  const visibleAnnotations =
    activeTab.value === "pending"
      ? [...pendingAnnotations, ...recentlyDoneAnnotations]
      : completedAnnotations;
  const checkedPendingAnnotations = pendingAnnotations.filter((annotation) =>
    checkedAnnotationIds.value.includes(annotation.id),
  );
  const isAllPendingChecked =
    pendingAnnotations.length > 0 && checkedPendingAnnotations.length === pendingAnnotations.length;

  const toggleChecked = (annotationId: string) => {
    checkedAnnotationIds.value = checkedAnnotationIds.value.includes(annotationId)
      ? checkedAnnotationIds.value.filter((checkedId) => checkedId !== annotationId)
      : [...checkedAnnotationIds.value, annotationId];
  };

  const sendChecked = (agentName: string, deliveryMode: DeliveryMode) =>
    sendAnnotationsToAgent(checkedPendingAnnotations, agentName, deliveryMode).then(() => {
      playEventSound("sent");
      checkedAnnotationIds.value = [];
    });

  if (selectedAnnotation) {
    const selectedStatus = selectedAnnotation.status ?? "pending";
    return (
      <div className="overflow-y-auto" style={{ maxHeight: AGENTATION_HISTORY_MAX_HEIGHT_PX }}>
        <AnnotationDetail
          annotation={selectedAnnotation}
          statusLabel={STATUS_LABELS[selectedStatus] ?? selectedStatus}
          statusColor={STATUS_COLORS[selectedStatus] ?? "#666"}
          onOpenInPage={() => openAnnotation(selectedAnnotation, annotations)}
          onBack={() => {
            selectedAnnotationId.value = null;
          }}
        />
      </div>
    );
  }

  return (
    <div
      className="flex flex-col text-[12px]"
      style={{ maxHeight: AGENTATION_HISTORY_MAX_HEIGHT_PX }}
    >
      <div className="flex gap-1 p-1.5" style={{ borderBottom: "1px solid #222" }}>
        {HISTORY_TABS.map((historyTab) => {
          const count =
            historyTab.id === "pending" ? pendingAnnotations.length : completedAnnotations.length;
          const isActive = activeTab.value === historyTab.id;
          return (
            <button
              key={historyTab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                activeTab.value = historyTab.id;
              }}
              className={cn(
                "flex-1 flex items-center justify-center gap-1.5 h-7 rounded transition-colors",
                isActive
                  ? "bg-[#8e61e3]/15 text-[#cdb8ff]"
                  : "text-[#999] hover:text-white hover:bg-[#1e1e1e]",
              )}
            >
              {historyTab.label}
              <span
                className={cn(
                  "px-1.5 rounded-full text-[10px]",
                  isActive ? "bg-[#8e61e3]/30" : "bg-[#1e1e1e]",
                )}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {activeTab.value === "pending" && isServerAvailable && pendingAnnotations.length > 0 && (
        <AgentationSendBar
          agents={agents}
          selectedCount={checkedPendingAnnotations.length}
          isAllSelected={isAllPendingChecked}
          onToggleAll={() => {
            checkedAnnotationIds.value = isAllPendingChecked
              ? []
              : pendingAnnotations.map((annotation) => annotation.id);
          }}
          onSend={sendChecked}
        />
      )}

      <div className="flex-1 overflow-y-auto p-1.5">
        {!isServerAvailable && (
          <div className="px-2 py-3 text-[#888]">
            No hay conexión con el servidor de Agentation. Levántalo con{" "}
            <span className="text-white">npx agentation-mcp server</span>.
          </div>
        )}
        {isServerAvailable && visibleAnnotations.length === 0 && (
          <div className="px-2 py-3 text-[#888]">
            {activeTab.value === "pending"
              ? "No hay anotaciones pendientes."
              : "Todavía no hay anotaciones completadas."}
          </div>
        )}
        {visibleAnnotations.map((annotation) => {
          const status = annotation.status ?? "pending";
          const hasMegaContext = Boolean(annotation.attributes?.["react-scan"]);
          const destination = annotation.attributes?.destino;
          const claimedBy = annotation.attributes?.tomadoPor;
          const isChecked = checkedAnnotationIds.value.includes(annotation.id);
          const workState = getWorkState(annotation, annotations);
          return (
            <div
              key={annotation.id}
              className={cn(
                "flex items-start gap-1 rounded transition-colors hover:bg-[#141414]",
                isChecked && "bg-[#8e61e3]/10",
              )}
            >
              {activeTab.value === "pending" && !isCompletedAnnotation(annotation) && (
                <button
                  type="button"
                  title={isChecked ? "Quitar de la selección" : "Seleccionar"}
                  aria-pressed={isChecked}
                  onClick={() => toggleChecked(annotation.id)}
                  className="flex items-center justify-center w-6 h-8 shrink-0"
                >
                  <SelectionCheckbox isChecked={isChecked} />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  selectedAnnotationId.value = annotation.id;
                }}
                className={cn(
                  "flex flex-1 min-w-0 flex-col gap-1 py-2 pr-2 text-left",
                  (activeTab.value !== "pending" || isCompletedAnnotation(annotation)) && "pl-2",
                )}
              >
                <span className="flex items-center gap-2 w-full min-w-0">
                  <span
                    className="w-1.5 h-1.5 shrink-0 rounded-full"
                    style={{ background: STATUS_COLORS[status] ?? "#666" }}
                  />
                  {annotation.attributes?.[MOCKUP_TYPE_ATTRIBUTE] === "grabacion" && (
                    <span className="shrink-0 px-1.5 rounded bg-[#f87171]/15 text-[10px] leading-4 text-[#fca5a5]">
                      Grabación
                    </span>
                  )}
                  {annotation.attributes?.[MOCKUP_TYPE_ATTRIBUTE] === MOCKUP_TYPE && (
                    <span className="shrink-0 px-1.5 rounded bg-[#8e61e3]/20 text-[10px] leading-4 text-[#cdb8ff]">
                      Mockup
                    </span>
                  )}
                  <AnnotationTagBadges annotation={annotation} />
                  <span className="truncate text-white">
                    {annotation.comment || "(sin comentario)"}
                  </span>
                </span>
                <span className="flex items-center gap-2 pl-3.5 text-[11px] text-[#777] min-w-0">
                  <span className="truncate">
                    {annotation.element ?? annotation.elementPath ?? ""}
                  </span>
                  <span className="shrink-0">
                    · {workState?.kind === "queued" ? "En cola" : (STATUS_LABELS[status] ?? status)}
                  </span>
                  <span className="shrink-0">· {formatRelativeTime(annotation)}</span>
                  {hasMegaContext && <span className="shrink-0 text-[#b8a2f0]">✦</span>}
                  {Boolean(annotation.thread?.length) && (
                    <span className="shrink-0">· {annotation.thread?.length} msj</span>
                  )}
                </span>
                {isCompletedAnnotation(annotation) && status === "resolved" ? (
                  <span className="flex items-center pl-3.5 pr-1 pt-0.5 text-[10.5px]">
                    {activeTab.value === "pending" ? (
                      <DoneProgress
                        agentName={claimedBy ?? (destination && getDestinationLabel(destination))}
                        completedAt={readUpdatedTime(annotation)}
                        onExpire={() => {
                          expiredDoneTick.value++;
                        }}
                      />
                    ) : (
                      <DoneBadge
                        agentName={claimedBy ?? (destination && getDestinationLabel(destination))}
                      />
                    )}
                  </span>
                ) : (
                  (destination || workState) && (
                    <span className="flex items-center gap-1.5 pl-3.5 text-[10.5px]">
                      {destination && !claimedBy && (
                        <span
                          className={cn(
                            "px-1.5 h-5 flex items-center rounded",
                            hasNoOpenSession(destination, agents)
                              ? "bg-[#f87171]/15 text-[#fca5a5]"
                              : "bg-[#8e61e3]/15 text-[#cdb8ff]",
                          )}
                          title={
                            hasNoOpenSession(destination, agents)
                              ? "No hay ninguna sesión abierta con ese nombre: reenvíala a otra"
                              : undefined
                          }
                        >
                          → {getDestinationLabel(destination)}
                          {hasNoOpenSession(destination, agents) &&
                            " · sin sesión abierta"}
                        </span>
                      )}
                      {workState?.kind === "working" && <WorkingBadge agentName={claimedBy} />}
                      {workState?.kind === "queued" && (
                        <QueuedBadge agentName={claimedBy} position={workState.queuePosition} />
                      )}
                    </span>
                  )
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
