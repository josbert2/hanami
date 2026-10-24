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
import {
  AgentationSendBar,
  SelectionCheckbox,
  TrashIcon,
  getDestinationLabel,
} from "./agentation-send-bar";
import {
  DELETE_UNDO_WINDOW_MS,
  dismissFailedDeletion,
  retryFailedDeletion,
  scheduleDeletion,
  signalFailedDeletion,
  signalHiddenAnnotationIds,
  signalPendingDeletion,
  undoDeletion,
} from "~web/utils/agentation-deletion";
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
          className="lh-chip"
          style={{ color: priorityOption.color, background: `${priorityOption.color}26` }}
        >
          {priorityOption.label}
        </span>
      )}
      {readLabels(annotation).map((label) => (
        <span key={label} className="lh-chip">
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
  <span className="lh-badge">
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
  <span className="lh-badge is-work">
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
      <span className="lh-badge is-done shrink-0">
        <DotMatrixCheck />
        hecho{agentName ? ` · ${agentName}` : ""}
      </span>
      <span className="lh-progress">
        <span ref={refFill} />
      </span>
    </span>
  );
};

const DoneBadge = ({ agentName }: WorkingBadgeProps) => (
  <span className="lh-badge is-done">
    <DotMatrixCheck />
    hecho{agentName ? ` · ${agentName}` : ""}
  </span>
);

// Deleting an annotation an agent is working on is the only delete that asks first.
const isInProgressWithAgent = (annotation: AgentationAnnotation) =>
  !isCompletedAnnotation(annotation) &&
  (annotation.status === "acknowledged" || Boolean(annotation.attributes?.tomadoPor));

const readAgentName = (annotation: AgentationAnnotation) => {
  const agentName = annotation.attributes?.tomadoPor ?? annotation.attributes?.destino;
  return agentName ? getDestinationLabel(agentName) : "un agente";
};

const pluralize = (count: number, singular: string, plural: string) =>
  `${count} ${count === 1 ? singular : plural}`;

const UndoToast = () => {
  const pendingDeletion = signalPendingDeletion.value;
  const refDrain = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!pendingDeletion) return;
    const remainingMs = Math.max(0, DELETE_UNDO_WINDOW_MS - (Date.now() - pendingDeletion.startedAt));
    const drain = refDrain.current?.animate(
      [{ transform: `scaleX(${remainingMs / DELETE_UNDO_WINDOW_MS})` }, { transform: "scaleX(0)" }],
      { duration: remainingMs, easing: "linear", fill: "forwards" },
    );
    return () => drain?.cancel();
  }, [pendingDeletion?.startedAt]);

  if (!pendingDeletion) return null;
  return (
    <div className="lh-toast" role="status">
      <span className="lh-toast-text">
        Borraste {pluralize(pendingDeletion.annotations.length, "anotación", "anotaciones")}
      </span>
      <button type="button" onClick={undoDeletion} className="lh-btn is-sm is-ghost">
        <svg className="lh-svg" width="13" height="13" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M9 14L4 9l5-5" />
          <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
        </svg>
        Deshacer
      </button>
      <span className="lh-drain">
        <i ref={refDrain} />
      </span>
    </div>
  );
};

const FailedDeletionBanner = () => {
  const failedAnnotations = signalFailedDeletion.value;
  if (!failedAnnotations?.length) return null;
  return (
    <div className="lh-banner" role="alert">
      <svg className="lh-svg" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8v4M12 16h.01" />
      </svg>
      <span className="lh-banner-text">
        {failedAnnotations.length === 1
          ? `No se pudo borrar «${failedAnnotations[0].comment || "(sin comentario)"}».`
          : `No se pudieron borrar ${failedAnnotations.length} anotaciones.`}{" "}
        El servidor de Agentation no responde.
      </span>
      <button type="button" onClick={retryFailedDeletion} className="lh-btn is-sm">
        Reintentar
      </button>
      <button
        type="button"
        title="Cerrar"
        onClick={dismissFailedDeletion}
        className="lh-icon"
        style={{ width: 24, height: 24 }}
      >
        <svg className="lh-svg" width="12" height="12" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  );
};

export const AgentationHistory = ({
  annotations: allAnnotations,
  agents,
  isServerAvailable,
}: AgentationHistoryProps) => {
  const activeTab = useSignal<HistoryTabId>("pending");
  const selectedAnnotationId = useSignal<string | null>(null);
  const checkedAnnotationIds = useSignal<Array<string>>([]);
  const confirmingRowId = useSignal<string | null>(null);
  const isConfirmingChecked = useSignal(false);
  const expiredDoneTick = useSignal(0);
  // Reading the tick re-filters the list the moment a done countdown ends.
  void expiredDoneTick.value;
  const hiddenAnnotationIds = signalHiddenAnnotationIds.value;
  const annotations = allAnnotations.filter((annotation) => !hiddenAnnotationIds.has(annotation.id));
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
  const checkedInProgress = checkedPendingAnnotations.filter(isInProgressWithAgent);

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

  const deleteNow = (annotationsToDelete: Array<AgentationAnnotation>) => {
    const deletedIds = annotationsToDelete.map((annotation) => annotation.id);
    checkedAnnotationIds.value = checkedAnnotationIds.value.filter(
      (checkedId) => !deletedIds.includes(checkedId),
    );
    confirmingRowId.value = null;
    isConfirmingChecked.value = false;
    scheduleDeletion(annotationsToDelete);
  };

  const requestRowDelete = (annotation: AgentationAnnotation) => {
    if (isInProgressWithAgent(annotation)) {
      isConfirmingChecked.value = false;
      confirmingRowId.value = annotation.id;
      return;
    }
    deleteNow([annotation]);
  };

  const requestCheckedDelete = () => {
    if (checkedInProgress.length) {
      confirmingRowId.value = null;
      isConfirmingChecked.value = true;
      return;
    }
    deleteNow(checkedPendingAnnotations);
  };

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

  const renderEmptyState = () => {
    if (!isServerAvailable)
      return (
        <div className="lh-empty">
          <p className="lh-et">No hay conexión con el servidor de Agentation.</p>
          <p className="lh-es">
            Levántalo con <code>npx agentation-mcp server</code>.
          </p>
        </div>
      );
    if (visibleAnnotations.length) return null;
    return activeTab.value === "pending" ? (
      <div className="lh-empty">
        <p className="lh-et">No hay anotaciones pendientes.</p>
        <p className="lh-es">Las nuevas anotaciones que hagas en la página aparecen aquí.</p>
      </div>
    ) : (
      <div className="lh-empty">
        <p className="lh-et">Todavía no hay anotaciones completadas.</p>
        <p className="lh-es">Lo que los agentes terminen aparece aquí.</p>
      </div>
    );
  };

  const renderCheckedConfirm = () => {
    const firstInProgress = checkedInProgress[0];
    return (
      <div className="lh-selbar is-confirm" role="alertdialog">
        <div className="lh-line">
          <span className="lh-ctext">
            ¿Borrar {pluralize(checkedPendingAnnotations.length, "anotación", "anotaciones")}?
          </span>
        </div>
        <div className="lh-rwarn">
          {checkedInProgress.length === 1
            ? `Una está en curso con ${readAgentName(firstInProgress)}; deja de recibirla.`
            : `${checkedInProgress.length} están en curso con un agente; dejan de recibirlas.`}
        </div>
        <div className="lh-line is-end">
          <button
            type="button"
            className="lh-btn is-sm"
            onClick={() => {
              isConfirmingChecked.value = false;
            }}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="lh-btn is-sm is-danger"
            onClick={() => deleteNow(checkedPendingAnnotations)}
          >
            Borrar {checkedPendingAnnotations.length}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col" style={{ maxHeight: AGENTATION_HISTORY_MAX_HEIGHT_PX }}>
      <div className="lh-tabs" role="tablist">
        {HISTORY_TABS.map((historyTab) => {
          const count = !isServerAvailable
            ? 0
            : historyTab.id === "pending"
              ? pendingAnnotations.length
              : completedAnnotations.length;
          const isActive = activeTab.value === historyTab.id;
          return (
            <button
              key={historyTab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                activeTab.value = historyTab.id;
                confirmingRowId.value = null;
                isConfirmingChecked.value = false;
              }}
              className={cn("lh-tab", isActive && "is-on")}
            >
              {historyTab.label}
              <span className="lh-cnt">{count}</span>
            </button>
          );
        })}
      </div>

      {activeTab.value === "pending" &&
        isServerAvailable &&
        pendingAnnotations.length > 0 &&
        (isConfirmingChecked.value && checkedInProgress.length ? (
          renderCheckedConfirm()
        ) : (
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
            onDelete={requestCheckedDelete}
          />
        ))}

      {activeTab.value === "completed" && isServerAvailable && completedAnnotations.length > 0 && (
        <div className="lh-bar is-between">
          <span className="lh-dimtx">
            {pluralize(completedAnnotations.length, "completada", "completadas")}
          </span>
          <button
            type="button"
            className="lh-btn is-sm is-ghost"
            onClick={() => deleteNow(completedAnnotations)}
          >
            <TrashIcon size={13} />
            Limpiar completadas
          </button>
        </div>
      )}

      {isServerAvailable && <FailedDeletionBanner />}

      <div className="flex-1 min-h-0 overflow-y-auto">
        {renderEmptyState()}
        {isServerAvailable && visibleAnnotations.length > 0 && (
          <div className="lh-list">
            {visibleAnnotations.map((annotation) => {
              const status = annotation.status ?? "pending";
              const hasMegaContext = Boolean(annotation.attributes?.["react-scan"]);
              const destination = annotation.attributes?.destino;
              const claimedBy = annotation.attributes?.tomadoPor;
              const isChecked = checkedAnnotationIds.value.includes(annotation.id);
              const workState = getWorkState(annotation, annotations);
              const isSelectable =
                activeTab.value === "pending" && !isCompletedAnnotation(annotation);
              const selectionCell = isSelectable && (
                <button
                  type="button"
                  title={isChecked ? "Quitar de la selección" : "Seleccionar"}
                  aria-pressed={isChecked}
                  onClick={() => toggleChecked(annotation.id)}
                  className="lh-rcb"
                >
                  <SelectionCheckbox isChecked={isChecked} />
                </button>
              );

              if (confirmingRowId.value === annotation.id) {
                return (
                  <div
                    key={annotation.id}
                    role="alertdialog"
                    className={cn("lh-row is-confirming", !isSelectable && "is-nosel")}
                  >
                    {selectionCell}
                    <span className="lh-rb">
                      <span className="lh-rt">
                        <span className="lh-tt is-wrap">
                          ¿Borrar «{annotation.comment || "(sin comentario)"}»?
                        </span>
                      </span>
                      <span className="lh-rwarn">
                        {readAgentName(annotation)} está trabajando en esta. Si la borras, deja de
                        recibirla.
                      </span>
                      <span className="lh-rconf">
                        <button
                          type="button"
                          className="lh-btn is-sm"
                          onClick={() => {
                            confirmingRowId.value = null;
                          }}
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          className="lh-btn is-sm is-danger"
                          onClick={() => deleteNow([annotation])}
                        >
                          Borrar igual
                        </button>
                      </span>
                    </span>
                  </div>
                );
              }

              return (
                <div
                  key={annotation.id}
                  className={cn("lh-row", isChecked && "is-sel", !isSelectable && "is-nosel")}
                >
                  {selectionCell}
                  <button
                    type="button"
                    onClick={() => {
                      selectedAnnotationId.value = annotation.id;
                    }}
                    className="lh-rb"
                  >
                    <span className="lh-rt">
                      <span className={cn("lh-dot", `is-${status}`)} />
                      {annotation.attributes?.[MOCKUP_TYPE_ATTRIBUTE] === "grabacion" && (
                        <span className="lh-chip" style={{ background: "#f8717126", color: "#fca5a5" }}>
                          Grabación
                        </span>
                      )}
                      {annotation.attributes?.[MOCKUP_TYPE_ATTRIBUTE] === MOCKUP_TYPE && (
                        <span className="lh-chip">Mockup</span>
                      )}
                      <AnnotationTagBadges annotation={annotation} />
                      <span className="lh-tt">{annotation.comment || "(sin comentario)"}</span>
                    </span>
                    <span className="lh-rm">
                      <span className="lh-el">
                        {annotation.element ?? annotation.elementPath ?? ""}
                      </span>
                      <span>
                        · {workState?.kind === "queued" ? "En cola" : (STATUS_LABELS[status] ?? status)}
                      </span>
                      <span>· {formatRelativeTime(annotation)}</span>
                      {hasMegaContext && <span className="text-[#c6f432]">✦</span>}
                      {Boolean(annotation.thread?.length) && (
                        <span>· {annotation.thread?.length} msj</span>
                      )}
                    </span>
                    {isCompletedAnnotation(annotation) && status === "resolved" ? (
                      <span className="lh-rbadges">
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
                        <span className="lh-rbadges">
                          {destination && !claimedBy && (
                            <span
                              className={cn(
                                "lh-badge",
                                hasNoOpenSession(destination, agents) && "is-warn",
                              )}
                              title={
                                hasNoOpenSession(destination, agents)
                                  ? "No hay ninguna sesión abierta con ese nombre: reenvíala a otra"
                                  : undefined
                              }
                            >
                              → {getDestinationLabel(destination)}
                              {hasNoOpenSession(destination, agents) && " · sin sesión abierta"}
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
                  <button
                    type="button"
                    title="Borrar"
                    aria-label={`Borrar «${annotation.comment || "(sin comentario)"}»`}
                    onClick={() => requestRowDelete(annotation)}
                    className="lh-icon lh-rowtrash"
                  >
                    <TrashIcon />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <UndoToast />
    </div>
  );
};
