import { signal } from "@preact/signals";
import { useEffect, useRef } from "preact/hooks";
import { createPortal } from "preact/compat";
import {
  COMPANION_ATTACHMENT_ENDPOINT,
  COMPANION_CANVAS_PX,
  COMPANION_CONFUSED_MS,
  COMPANION_EXPANDED_CANVAS_PX,
  COMPANION_FINISHED_AUTO_CLOSE_MS,
  COMPANION_ISLAND_DRAG_THRESHOLD_PX,
  COMPANION_ISLAND_EXPANDED_WIDTH_PX,
  COMPANION_ISLAND_POSITION_STORAGE_KEY,
  COMPANION_ISLAND_TEXT_MAX_WIDTH_PX,
  COMPANION_ISLAND_TOP_PX,
  COMPANION_SEARCHING_MAX_MS,
  IRIS_CANVAS_PX,
  REACT_SCAN_ROOT_ID,
  WORKING_OVERLAY_Z_INDEX,
} from "~web/constants";
import { signalIsWorkBoardOpen, signalThreadModalAnnotationId } from "~web/state";
import {
  ANY_AGENT,
  type AgentationAnnotation,
  createAnnotation,
  readQuestionOptions,
  replyInThread,
} from "~web/utils/agentation-server";
import {
  type AgentationStatusSummary,
  signalAgentationStatus,
  signalAgentationStatusAnnotations,
  signalIsAgentationUnreachable,
} from "~web/utils/agentation-status";
import { buildLensApiUrl } from "~web/utils/build-lens-api-url";
import {
  signalCompanionCharacter,
  signalCompanionPreview,
  signalIslandMode,
} from "~web/utils/companion-settings";
import { cn, readLocalStorage, saveLocalStorage } from "~web/utils/helpers";
import type { IrisMood } from "~web/utils/iris-character";
import { isEmbeddedInMobileLab } from "~web/utils/is-embedded-in-mobile-lab";
import {
  getActiveCompanionEngine,
  loadLocalCompanion,
  signalLocalCompanion,
} from "~web/utils/local-companion";
import { readPendingQuestion } from "~web/utils/read-pending-question";
import { getDestinationLabel, readSavedDestination } from "./agentation-send-bar";
import { COMPANION_STATES, CompanionCanvas, IRIS_MOODS, IrisCanvas } from "./companion-characters";
import { type IslandAttachment, type IslandView, IslandViews } from "./companion-island-views";

const STATUS_LABELS: Record<AgentationStatusSummary["kind"], string> = {
  working: "trabajando",
  waiting: "te preguntó algo",
  queued: "en cola",
  done: "terminó",
};

const STATUS_COLORS: Record<AgentationStatusSummary["kind"], string> = {
  working: "text-[#cdb8ff]",
  waiting: "text-[#fbbf24]",
  queued: "text-[#999]",
  done: "text-[#7ee2b8]",
};

interface IslandPosition {
  // Horizontal offset from the page's center and distance from the top, in px.
  offsetX: number;
  top: number;
}

// Wherever it sits it covers something of the page, so it can be dragged away; the spot is remembered per site.
const signalIslandPosition = /* @__PURE__ */ signal<IslandPosition>(
  readLocalStorage<IslandPosition>(COMPANION_ISLAND_POSITION_STORAGE_KEY) ?? {
    offsetX: 0,
    top: COMPANION_ISLAND_TOP_PX,
  },
);
const signalIsExpanded = /* @__PURE__ */ signal(false);
// A view the user opened (prompt, upload…) wins over the one the work state suggests.
const signalChosenView = /* @__PURE__ */ signal<IslandView | null>(null);
const signalAttachments = /* @__PURE__ */ signal<Array<IslandAttachment>>([]);
const signalUpload = /* @__PURE__ */ signal<{ name: string; percent: number } | null>(null);
const signalIsConfused = /* @__PURE__ */ signal(false);
// The finished request the island opened for; it stays on screen after the lens stops calling it "recent".
const signalFinishedAnnotationId = /* @__PURE__ */ signal<string | null>(null);

const clampPosition = (position: IslandPosition): IslandPosition => ({
  offsetX: Math.max(
    -window.innerWidth / 2 + 24,
    Math.min(window.innerWidth / 2 - 24, position.offsetX),
  ),
  top: Math.max(0, Math.min(window.innerHeight - 40, position.top)),
});

const describeStatus = (status: AgentationStatusSummary) => {
  if (status.kind === "queued") return `${status.queuedCount} en cola`;
  const agent = status.agentName ? ` · ${status.agentName}` : "";
  return `${STATUS_LABELS[status.kind]}${agent}`;
};

const deriveView = (status: AgentationStatusSummary | null, isUnreachable: boolean): IslandView => {
  if (isUnreachable) return "error";
  if (!status) return "empty";
  if (status.kind === "waiting") return "question";
  if (status.kind === "done") return "finished";
  return "overview";
};

const collapse = () => {
  signalIsExpanded.value = false;
  signalChosenView.value = null;
  signalFinishedAnnotationId.value = null;
};

const openView = (view: IslandView) => {
  signalChosenView.value = view;
  signalIsExpanded.value = true;
};

const uploadAttachment = (file: File) =>
  new Promise<IslandAttachment>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open(
      "POST",
      buildLensApiUrl(`${COMPANION_ATTACHMENT_ENDPOINT}?nombre=${encodeURIComponent(file.name)}`),
    );
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        signalUpload.value = {
          name: file.name,
          percent: Math.round((event.loaded / event.total) * 100),
        };
      }
    };
    request.onload = () => {
      if (request.status !== 200) return reject(new Error(String(request.status)));
      const saved: { ruta: string; nombre: string } = JSON.parse(request.responseText);
      resolve({ nombre: file.name, ruta: saved.ruta });
    };
    request.onerror = () => reject(new Error("upload failed"));
    request.send(file);
  });

const describeAttachments = (attachments: Array<IslandAttachment>) =>
  attachments.length
    ? `\n\nArchivos adjuntos (léelos desde el disco):\n${attachments.map((attachment) => `- ${attachment.ruta}`).join("\n")}`
    : "";

// A notch-like island at the top of the page with the lens's companion, saying what Claude is doing with your
// requests; it opens into views to answer, ask and drop files. Inside the Lens app the app's own Claude line
// covers this, so the island stays out of the page there.
export const CompanionIsland = () => {
  useEffect(loadLocalCompanion, []);
  const refIsland = useRef<HTMLDivElement>(null);
  const refSearchingId = useRef<{ id: string; since: number } | null>(null);
  const refAutoOpenedFor = useRef<string | null>(null);

  const status = signalAgentationStatus.value;
  const annotations = signalAgentationStatusAnnotations.value;
  const isUnreachable = signalIsAgentationUnreachable.value;
  const isExpanded = signalIsExpanded.value;
  const chosenView = signalChosenView.value;
  const localCompanion =
    signalCompanionCharacter.value === "local" ? signalLocalCompanion.value : null;
  const islandMode = signalIslandMode.value;
  const preview = signalCompanionPreview.value;
  const position = signalIslandPosition.value;
  const finishedAnnotationId = signalFinishedAnnotationId.value;
  const focusAnnotationId =
    chosenView === "finished" && finishedAnnotationId ? finishedAnnotationId : status?.annotationId;
  const focusAnnotation: AgentationAnnotation | undefined = focusAnnotationId
    ? annotations.find((annotation) => annotation.id === focusAnnotationId)
    : undefined;

  // Questions and finished work open the island on their own, once per request; finished work closes again.
  const autoOpenKey =
    status && (status.kind === "waiting" || status.kind === "done")
      ? `${status.kind}:${status.annotationId ?? status.comment}`
      : null;
  useEffect(() => {
    if (!autoOpenKey || refAutoOpenedFor.current === autoOpenKey) return;
    refAutoOpenedFor.current = autoOpenKey;
    signalIsExpanded.value = true;
    if (!autoOpenKey.startsWith("done")) {
      signalChosenView.value = null;
      return;
    }
    signalFinishedAnnotationId.value = signalAgentationStatus.peek()?.annotationId ?? null;
    signalChosenView.value = "finished";
    const closeTimeoutId = window.setTimeout(() => {
      if (signalChosenView.peek() === "finished") collapse();
    }, COMPANION_FINISHED_AUTO_CLOSE_MS);
    return () => window.clearTimeout(closeTimeoutId);
  }, [autoOpenKey]);

  // "Searching" lasts until Claude takes the request (or gives up after a while).
  useEffect(() => {
    const searching = refSearchingId.current;
    if (!searching || chosenView !== "searching") return;
    const isTaken = status?.annotationId === searching.id && status.kind !== "queued";
    const hasExpired = Date.now() - searching.since > COMPANION_SEARCHING_MAX_MS;
    if (isTaken || hasExpired) {
      refSearchingId.current = null;
      signalChosenView.value = null;
    }
  }, [status?.annotationId, status?.kind, chosenView]);

  useEffect(() => {
    if (!isExpanded) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") collapse();
    };
    const handlePointerDown = (event: PointerEvent) => {
      if (!refIsland.current || event.composedPath().includes(refIsland.current)) return;
      collapse();
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("pointerdown", handlePointerDown, true);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("pointerdown", handlePointerDown, true);
    };
  }, [isExpanded]);

  const shadowRoot = document.getElementById(REACT_SCAN_ROOT_ID)?.shadowRoot;
  if (!shadowRoot || isEmbeddedInMobileLab()) return null;
  const isHiddenByMode = islandMode === "never" || (islandMode === "requests" && !status);
  if (isHiddenByMode && !preview && !isExpanded) return null;

  const mood: IrisMood = status?.kind ?? "idle";
  // Being unreachable trumps whatever view was chosen: nothing in it would work.
  const view: IslandView = signalIsConfused.value
    ? "confused"
    : isUnreachable
      ? "error"
      : (chosenView ?? deriveView(status, isUnreachable));
  const engineState = signalIsConfused.value
    ? "dizzy"
    : (preview?.state ??
      (view === "searching" ? "searching" : view === "error" ? "error" : COMPANION_STATES[mood]));
  const previewIrisMood = IRIS_MOODS.find((irisMood) => irisMood === preview?.state);
  const destination = readSavedDestination();
  const destinationLabel =
    destination === ANY_AGENT ? "cualquier sesión" : getDestinationLabel(destination);
  const agentName = status?.agentName ?? "Claude";

  const handleDizzy = () => {
    signalIsConfused.value = true;
    signalIsExpanded.value = true;
    window.setTimeout(() => {
      signalIsConfused.value = false;
    }, COMPANION_CONFUSED_MS);
  };

  const sendRequest = async (text: string) => {
    const attachments = signalAttachments.peek();
    const sentAt = new Date().toISOString();
    try {
      const created = await createAnnotation({
        comment: `${text}${describeAttachments(attachments)}`,
        element: "Pedido desde la isla",
        elementPath: "isla",
        attributes: { destino: destination, enviadoEn: sentAt, modoEnvio: "ahora", tipo: "pedido" },
      });
      refSearchingId.current = { id: created.id, since: Date.now() };
      signalAttachments.value = [];
      openView("searching");
    } catch {
      openView("error");
    }
  };

  const answerQuestion = async (answer: string) => {
    if (!focusAnnotation) return;
    await replyInThread(focusAnnotation, answer).catch(() => openView("error"));
    signalChosenView.value = null;
  };

  const dropFiles = async (files: Array<File>) => {
    if (!files.length) return;
    getActiveCompanionEngine()?.gulp?.();
    openView("uploading");
    const uploaded: Array<IslandAttachment> = [];
    for (const file of files) {
      signalUpload.value = { name: file.name, percent: 0 };
      try {
        uploaded.push(await uploadAttachment(file));
      } catch {
        signalUpload.value = null;
        openView("error");
        return;
      }
    }
    signalUpload.value = null;
    signalAttachments.value = [...signalAttachments.peek(), ...uploaded];
    openView("choose");
  };

  // A press that moves becomes a drag; one that doesn't stays a click.
  const handlePointerDown = (event: PointerEvent) => {
    const target = event.target;
    if (event.button !== 0 || !(target instanceof Element)) return;
    if (target.closest("input") || (signalIsExpanded.peek() && target.closest("button"))) return;
    const start = { x: event.clientX, y: event.clientY, position: signalIslandPosition.peek() };
    let isDragging = false;
    const handleMove = (moveEvent: PointerEvent) => {
      const deltaX = moveEvent.clientX - start.x;
      const deltaY = moveEvent.clientY - start.y;
      if (!isDragging && Math.hypot(deltaX, deltaY) < COMPANION_ISLAND_DRAG_THRESHOLD_PX) return;
      isDragging = true;
      signalIslandPosition.value = clampPosition({
        offsetX: start.position.offsetX + deltaX,
        top: start.position.top + deltaY,
      });
    };
    const handleUp = () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      if (!isDragging) return;
      saveLocalStorage(COMPANION_ISLAND_POSITION_STORAGE_KEY, signalIslandPosition.peek());
      const swallowClick = (clickEvent: Event) => clickEvent.stopPropagation();
      window.addEventListener("click", swallowClick, { capture: true, once: true });
    };
    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
  };

  const handleCompactClick = () => {
    getActiveCompanionEngine()?.greet?.();
    signalChosenView.value = null;
    signalIsExpanded.value = true;
  };

  const character = (size: number, className?: string) =>
    localCompanion ? (
      <CompanionCanvas
        companion={localCompanion}
        engineState={engineState}
        size={size}
        className={className}
        onDizzy={handleDizzy}
      />
    ) : (
      <IrisCanvas mood={previewIrisMood ?? mood} size={size} />
    );

  const tabs: Array<{ id: IslandView | null; label: string; icon: string }> = [
    {
      id: null,
      label: "Resumen",
      icon: "M2.5 7.2L8 2.5l5.5 4.7V13a.8.8 0 01-.8.8H10V10H6v3.8H3.3a.8.8 0 01-.8-.8z",
    },
    {
      id: "prompt",
      label: "Pídele a Claude",
      icon: "M3 2.5h10a1.5 1.5 0 011.5 1.5v6a1.5 1.5 0 01-1.5 1.5H7l-3.5 3v-3H3A1.5 1.5 0 011.5 10V4A1.5 1.5 0 013 2.5z",
    },
    { id: "upload", label: "Adjuntar archivos", icon: "M8 3v10M3 8h10" },
  ];
  const pendingCount = annotations.filter((annotation) => annotation.status === "pending").length;

  return createPortal(
    <div
      ref={refIsland}
      onPointerDown={handlePointerDown}
      onDragOver={(event) => {
        event.preventDefault();
        if (signalChosenView.peek() !== "upload") openView("upload");
      }}
      onDrop={(event) => {
        event.preventDefault();
        void dropFiles(Array.from(event.dataTransfer?.files ?? []));
      }}
      className={cn(
        "fixed bg-[#0a0a0a] font-mono text-[11px] text-left pointer-events-auto select-none touch-none overflow-hidden",
        "transition-[width,height,border-radius] duration-300 ease-out",
        isExpanded
          ? "rounded-[26px] cursor-default"
          : "rounded-full cursor-grab active:cursor-grabbing",
      )}
      style={{
        left: `calc(50% + ${position.offsetX}px)`,
        transform: "translateX(-50%)",
        top: position.top,
        width: isExpanded ? COMPANION_ISLAND_EXPANDED_WIDTH_PX : undefined,
        zIndex: WORKING_OVERLAY_Z_INDEX + 1,
        border: "1px solid #222",
        boxShadow: "0 14px 34px rgba(0, 0, 0, 0.45)",
      }}
    >
      {!isExpanded && (
        <button
          type="button"
          onClick={handleCompactClick}
          title="Abrir la isla · arrástrala para moverla"
          className={cn(
            "flex items-center gap-2 h-9 hover:bg-[#101010]",
            status ? "pl-1.5 pr-3.5" : "px-1.5",
          )}
        >
          {character(
            localCompanion ? COMPANION_CANVAS_PX : IRIS_CANVAS_PX,
            "shrink-0 -my-[7px] -ml-1",
          )}
          {status && (
            <span
              className="flex items-center gap-1.5 min-w-0"
              style={{ maxWidth: COMPANION_ISLAND_TEXT_MAX_WIDTH_PX }}
            >
              <span className={cn("shrink-0", STATUS_COLORS[status.kind])}>
                {describeStatus(status)}
              </span>
              {status.comment && (
                <span className="min-w-0 truncate text-[#b3b3b3]">— {status.comment}</span>
              )}
              {status.queuedCount > 0 && status.kind !== "queued" && (
                <span className="shrink-0 px-1.5 rounded bg-[#1e1e1e] text-[10px] text-[#999]">
                  +{status.queuedCount}
                </span>
              )}
            </span>
          )}
        </button>
      )}

      {isExpanded && (
        <div className="relative flex flex-col">
          <div className="flex items-center justify-between h-9 px-3">
            <div className="flex gap-0.5" role="tablist">
              {tabs.map((tab) => {
                const isActive =
                  tab.id === null
                    ? !chosenView || !["prompt", "upload"].includes(chosenView)
                    : chosenView === tab.id;
                return (
                  <button
                    key={tab.label}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={tab.label}
                    title={tab.label}
                    onClick={() => (tab.id ? openView(tab.id) : (signalChosenView.value = null))}
                    className={cn(
                      "flex items-center justify-center w-7 h-7 rounded-full transition-colors",
                      isActive
                        ? "bg-white/15 text-white"
                        : "text-[#777] hover:text-white hover:bg-white/10",
                    )}
                  >
                    <svg width="13" height="13" viewBox="0 0 16 16" aria-hidden="true">
                      <path
                        d={tab.icon}
                        fill={tab.id === "upload" ? "none" : "currentColor"}
                        stroke={tab.id === "upload" ? "currentColor" : "none"}
                        strokeWidth="1.8"
                        strokeLinecap="round"
                      />
                    </svg>
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-2 text-[#777]">
              {pendingCount > 0 && <span className="tabular-nums">{pendingCount === 1 ? "1 pendiente" : `${pendingCount} pendientes`}</span>}
              <button
                type="button"
                aria-label="Cerrar la isla"
                title="Cerrar (Esc)"
                onClick={collapse}
                className="flex items-center justify-center w-7 h-7 rounded-full hover:text-white hover:bg-white/10"
              >
                <svg width="11" height="11" viewBox="0 0 16 16" aria-hidden="true">
                  <path
                    d="M4 4l8 8M12 4l-8 8"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </div>
          </div>
          <div className="relative px-1.5 pb-1.5">
            <button
              type="button"
              aria-label="Tocar al personaje"
              title="Tócalo… sin abusar"
              onClick={() => getActiveCompanionEngine()?.slap?.()}
              className="absolute left-3 top-1/2 -translate-y-1/2 z-10 rounded-full"
            >
              {character(COMPANION_EXPANDED_CANVAS_PX)}
            </button>
            <IslandViews
              view={view}
              agentName={agentName}
              annotation={focusAnnotation}
              questionText={focusAnnotation ? readPendingQuestion(focusAnnotation) : ""}
              questionOptions={focusAnnotation ? readQuestionOptions(focusAnnotation) : []}
              queuedCount={status?.queuedCount ?? 0}
              destinationLabel={destinationLabel}
              attachments={signalAttachments.value}
              upload={signalUpload.value}
              onAnswer={(answer) => void answerQuestion(answer)}
              onSendRequest={(text) => void sendRequest(text)}
              onAskAboutAttachments={() => openView("prompt")}
              onSendAttachmentsAsRequest={() =>
                void sendRequest("Revisa estos archivos y dime qué ves.")
              }
              onOpenThread={() => {
                if (focusAnnotation) signalThreadModalAnnotationId.value = focusAnnotation.id;
                collapse();
              }}
              onOpenBoard={() => {
                signalIsWorkBoardOpen.value = true;
                collapse();
              }}
              onCollapse={collapse}
              onShowPrompt={() => openView("prompt")}
            />
          </div>
        </div>
      )}
    </div>,
    shadowRoot,
  );
};
