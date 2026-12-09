import { signal } from "@preact/signals";
import { useEffect, useRef } from "preact/hooks";
import { createPortal } from "preact/compat";
import {
  COMPANION_ABSENCE_MS,
  COMPANION_LAST_WATER_STORAGE_KEY,
  COMPANION_WATER_CHECK_MS,
  COMPANION_WATER_SNOOZE_MS,
  COMPANION_ATTACHMENT_ENDPOINT,
  COMPANION_MOOD_MAX_GAP_MS,
  COMPANION_MOOD_MIN_GAP_MS,
  COMPANION_CHARACTER_RESOLUTION_PX,
  COMPANION_CONFUSED_MS,
  COMPANION_FINISHED_AUTO_CLOSE_MS,
  COMPANION_ISLAND_COMPACT_HEIGHT_PX,
  COMPANION_ISLAND_COMPACT_IDLE_WIDTH_PX,
  COMPANION_ISLAND_COMPACT_STATUS_WIDTH_PX,
  COMPANION_ISLAND_DRAG_THRESHOLD_PX,
  COMPANION_ISLAND_ELEMENT_ID,
  COMPANION_ISLAND_EXPANDED_WIDTH_PX,
  COMPANION_ISLAND_NARROW_VIEWPORT_PX,
  COMPANION_ISLAND_POSITION_STORAGE_KEY,
  COMPANION_ISLAND_TOP_PX,
  COMPANION_OPENED_MOCKUPS_MAX,
  COMPANION_OPENED_MOCKUPS_STORAGE_KEY,
  COMPANION_SEARCHING_MAX_MS,
  MOBILE_LAB_URL,
  REACT_SCAN_ROOT_ID,
  WORKING_OVERLAY_Z_INDEX,
} from "~web/constants";
import { Icon } from "~web/components/icon";
import { fitIslandWidth } from "~web/utils/fit-island-width";
import {
  signalIsAnnotating,
  signalIsWorkBoardOpen,
  signalThreadModalAnnotationId,
  signalInspectToggleRequest,
  signalIsInspecting,
  signalWidgetViews,
} from "~web/state";
import {
  ANY_AGENT,
  type AgentationAnnotation,
  createAnnotation,
  fetchClaudeAgents,
  isCompletedAnnotation,
  releaseStuckAnnotation,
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
  signalIsCompanionShown,
  signalIslandMode,
  signalIslandNotice,
  pinIslandFromUrl,
  signalIslandSimulation,
  setWaterReminder,
  signalWaterReminder,
  simulateIslandView,
} from "~web/utils/companion-settings";
import { cn, readLocalStorage, saveLocalStorage } from "~web/utils/helpers";
import { isInLensPopover } from "./lens-select";
import type { IrisMood } from "~web/utils/iris-character";
import { isEmbeddedInMobileLab } from "~web/utils/is-embedded-in-mobile-lab";
import {
  getActiveCompanionEngine,
  loadLocalCompanion,
  signalLocalCompanion,
  triggerCompanionEmote,
} from "~web/utils/local-companion";
import {
  getCurrentStation,
  pauseMusic,
  signalIsMusicLoading,
  signalIsMusicPlaying,
  skipStation,
} from "~web/utils/music-player";
import { readPendingQuestion } from "~web/utils/read-pending-question";
import { getWorkState } from "~web/utils/agentation-work-state";
import {
  loadAgentAvatars,
  signalAgentAvatars,
  signalAvatarPreview,
} from "~web/utils/agent-avatars";
import { loadKits, signalKitMode, signalKits } from "~web/utils/lens-kits";
import { signalDismissedMockups, signalRecentMockups } from "~web/utils/recent-mockups";
import { requestClaudeDesign } from "~web/utils/send-to-claude-design";
import {
  dismissQuickSend,
  sendQuickOffer,
  sendQuickOfferToClaudeDesign,
  setQuickSendDestination,
  setQuickSendKit,
  signalQuickSend,
} from "~web/utils/quick-send";
import { getDestinationLabel, readSavedDestination } from "./agentation-send-bar";
import { COMPANION_STATES, CompanionCanvas, IRIS_MOODS, IrisCanvas } from "./companion-characters";
import {
  type MoodParticle,
  MoodParticles,
  pickRestingMood,
  type RestingMood,
} from "./companion-moods";
import { CaptureButton } from "./capture-button";
import { RecordButton } from "./record-button";
import { FeatureButton } from "./feature-extractor";
import { LensHistoryButton } from "./lens-history-panel";
import { RequestPreviewModal, signalRequestPreview } from "./request-preview-modal";
import { IslandMockupPanel } from "./companion-island-mockup";
import {
  toggleAnnotating,
  toggleScanOutlines,
} from "./index";
import { setLensChatOpen, signalIsLensChatOpen } from "~web/utils/lens-chat";
import { Toggle } from "~web/components/toggle";
import { ReactScanInternals } from "~core/index";
import { FPSMeter } from "~web/widget/fps-meter";
import { IslandMusicPanel } from "./companion-island-music";
import { IslandSettingsPanel } from "./companion-island-settings";
import { WorkspaceIslandPanel, type WorkspaceIslandMode, readWorkspaceIslandMode } from "./companion-island-workspace";
import { signalWorkspaceLens, signalWorkspaceTeam, startWorkspacesPolling } from "~web/utils/workspaces-bridge";
import { signalIsMobileStageOpen } from "./mobile-stage";
import { startLoginAutofill } from "~web/utils/login-autofill";
import { startLoginSavePrompt } from "~web/utils/login-save-prompt";
import { BOARD_ATTRIBUTE } from "~web/utils/board-delivery";
import { AgentationControlsRow, useAgentationControls } from "./agentation-menu";
import {
  ISLAND_VIEW_LAYOUTS,
  type IslandAttachment,
  type IslandCompactLine,
  IslandCompactRow,
  type IslandView,
  IslandViewContent,
  MusicEqualizer,
  readActivityLines,
} from "./companion-island-views";

const SAMPLE_ANNOTATION: AgentationAnnotation = {
  id: "simulado",
  comment: "Botón de precios en azul",
  status: "pending",
  thread: [
    { id: "simulado-1", timestamp: 0, role: "agent", content: "¿Lo dejo en azul o en violeta?" },
  ],
  attributes: {
    tomadoPor: "Wasin",
    actividadLog: JSON.stringify([
      { texto: "Leyendo src/routes/index.tsx" },
      { texto: "Editando PricingButton.tsx" },
      { texto: "Corriendo los tests" },
    ]),
    opcionesPregunta: JSON.stringify(["Azul", "Violeta"]),
  },
};
const SAMPLE_FINISHED: AgentationAnnotation = {
  ...SAMPLE_ANNOTATION,
  status: "resolved",
  thread: [
    {
      id: "simulado-2",
      timestamp: 0,
      role: "agent",
      content: "Listo: lo pasé a bg-primary y quedó azul en las dos páginas.",
    },
  ],
};
const readSampleMockup = (): AgentationAnnotation => ({
  ...SAMPLE_FINISHED,
  id: "simulado-mockup",
  comment: "Header del blog más compacto",
  attributes: {
    tomadoPor: "Wasin",
    modoMockup: "rediseno",
    enlaceMockup: buildLensApiUrl("/__react-scan/mockups/"),
  },
});
const ENGINE_STATE_BY_VIEW: Partial<Record<IslandView, string>> = {
  mockup: "finished",
  offer: "approval",
  water: "finished",
  overview: "working",
  question: "question",
  finished: "finished",
  error: "error",
  confused: "dizzy",
  searching: "searching",
  empty: "idle",
  workspace: "working",
};

const WORKSPACE_ENGINE_STATES: Record<WorkspaceIslandMode, string> = {
  permission: "approval",
  working: "working",
  finished: "finished",
  error: "error",
  offline: "sleeping",
};
const WORKSPACE_GLOW_COLORS: Record<WorkspaceIslandMode, string> = {
  permission: "rgba(245, 165, 36, 0.75)",
  working: "rgba(59, 158, 255, 0.7)",
  finished: "rgba(52, 211, 153, 0.7)",
  error: "rgba(248, 113, 113, 0.7)",
  offline: "rgba(140, 140, 140, 0.5)",
};
// El punto del chip del workspace es su estado (no el color del workspace): verde = conectado y libre.
const WORKSPACE_RING_COLORS: Record<WorkspaceIslandMode | "idle", string> = {
  permission: "#f5a524",
  working: "#3b9eff",
  finished: "#3dd68c",
  error: "#ff5a5f",
  offline: "#6b6b6b",
  idle: "#3dd68c",
};
const WORKSPACE_STATE_LABELS: Record<WorkspaceIslandMode | "idle", string> = {
  permission: "espera tu permiso",
  working: "trabajando",
  finished: "listo",
  error: "se detuvo",
  offline: "sin conexión",
  idle: "libre",
};

// The prototype's motion: a springy open (it overshoots a hair) and a quicker, flat close.
const SPRING = "cubic-bezier(.32, 1.22, .42, 1)";
const CLOSING_EASE = "cubic-bezier(.45, 0, .2, 1)";
const ISLAND_FONT = '"Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';
const ISLAND_HEADER_PX = 36;
const OFFER_KIT_ROW_PX = 32;
const ISLAND_CARD_INSET_PX = 10;
// Mientras anotas, las herramientas de Agentation van en una franja abajo de la isla (las pestañas siguen arriba).
const ANNOTATION_BAR_PX = 36;
// La franja se come parte del margen inferior de la tarjeta, así no queda un hueco entre las dos.
const ANNOTATION_BAR_OVERLAP_PX = 6;
// Compact: the character's center x, center y and body size inside the pill.
const COMPACT_CHARACTER: [number, number, number] = [26, 20, 30];
const ALL_VIEWS = Object.keys(ISLAND_VIEW_LAYOUTS) as Array<IslandView>;
const GLOW_COLORS: Partial<Record<IslandView, string>> = {
  overview: "rgba(167, 139, 250, 0.7)",
  offer: "rgba(167, 139, 250, 0.7)",
  water: "rgba(56, 189, 248, 0.75)",
  question: "rgba(34, 211, 238, 0.7)",
  finished: "rgba(52, 211, 153, 0.7)",
  mockup: "rgba(52, 211, 153, 0.7)",
  music: "rgba(167, 139, 250, 0.7)",
  error: "rgba(248, 113, 113, 0.7)",
  confused: "rgba(244, 114, 182, 0.7)",
  prompt: "rgba(129, 140, 248, 0.7)",
  searching: "rgba(129, 140, 248, 0.7)",
  empty: "rgba(167, 139, 250, 0.55)",
  upload: "rgba(167, 139, 250, 0.55)",
  choose: "rgba(167, 139, 250, 0.55)",
};


// Dónde se pega la isla: 8 imanes (3 por borde, compartiendo esquinas; el centro de la pantalla no).
type IslandDockH = "left" | "center" | "right";
type IslandDockV = "top" | "middle" | "bottom";
interface IslandDock {
  h: IslandDockH;
  v: IslandDockV;
}
const DEFAULT_ISLAND_DOCK: IslandDock = { h: "center", v: "top" };
const ISLAND_DOCK_STORAGE_KEY = `${COMPANION_ISLAND_POSITION_STORAGE_KEY}-dock-v2`;
const readIslandDock = (): IslandDock => {
  const saved = readLocalStorage<IslandDock>(ISLAND_DOCK_STORAGE_KEY);
  const isValid =
    saved &&
    ["left", "center", "right"].includes(saved.h) &&
    ["top", "middle", "bottom"].includes(saved.v) &&
    !(saved.h === "center" && saved.v === "middle");
  return isValid ? saved : DEFAULT_ISLAND_DOCK;
};

// Se pega en un borde y se recuerda por sitio; mientras se arrastra va libre y al soltarla salta al imán más cercano.
const signalIslandDock = /* @__PURE__ */ signal<IslandDock>(readIslandDock());
const signalIslandDrag = /* @__PURE__ */ signal<{ left: number; top: number } | null>(null);
const signalViewport = /* @__PURE__ */ signal({
  width: typeof window === "undefined" ? 0 : window.innerWidth,
  height: typeof window === "undefined" ? 0 : window.innerHeight,
});
const signalIsExpanded = /* @__PURE__ */ signal(false);
const signalIsIslandMoreOpen = /* @__PURE__ */ signal(false);
// A view the user opened (prompt, upload…) wins over the one the work state suggests.
const signalChosenView = /* @__PURE__ */ signal<IslandView | null>(null);
const signalAttachments = /* @__PURE__ */ signal<Array<IslandAttachment>>([]);
const signalUpload = /* @__PURE__ */ signal<{ name: string; percent: number } | null>(null);
const signalIsConfused = /* @__PURE__ */ signal(false);
const signalIsForClaudeDesign = /* @__PURE__ */ signal(false);
// Water reminder: when you last drank (or snoozed), and whether it's time now.
const signalIsWaterTime = /* @__PURE__ */ signal(false);
const readLastWaterAt = () => readLocalStorage<number>(COMPANION_LAST_WATER_STORAGE_KEY) ?? 0;
const saveLastWaterAt = (time: number) => saveLocalStorage(COMPANION_LAST_WATER_STORAGE_KEY, time);
const WATER_CELEBRATION_MS = 1600;
const WATER_EMOTE_DELAY_MS = 600;
const WATER_MOOD: RestingMood = "water";
// The finished view closes itself; this is its clock (paused while the pointer is over the island).
interface AutoClose {
  deadline: number | null;
  remainingMs: number;
}
const signalAutoClose = /* @__PURE__ */ signal<AutoClose | null>(null);
const AUTO_CLOSE_TICK_MS = 100;

const pauseAutoClose = () => {
  const autoClose = signalAutoClose.peek();
  if (!autoClose?.deadline) return;
  signalAutoClose.value = {
    deadline: null,
    remainingMs: Math.max(0, autoClose.deadline - Date.now()),
  };
};

const resumeAutoClose = () => {
  const autoClose = signalAutoClose.peek();
  if (!autoClose || autoClose.deadline) return;
  signalAutoClose.value = {
    deadline: Date.now() + autoClose.remainingMs,
    remainingMs: autoClose.remainingMs,
  };
};

// Sessions to offer a new annotation to, read when one shows up.
const signalOfferDestinations = /* @__PURE__ */ signal<Array<string>>([]);

// Resting moods: particles in flight, and whether the character dozed off because nobody was around.
const signalMoodParticles = /* @__PURE__ */ signal<Array<MoodParticle>>([]);
const signalIsAsleep = /* @__PURE__ */ signal(false);
let nextParticleId = 0;

// The finished request the island opened for; it stays on screen after the lens stops calling it "recent".
const signalFinishedAnnotationId = /* @__PURE__ */ signal<string | null>(null);
// The ready mockup the island opened for, so it stays the one shown while others arrive.
const signalMockupAnnotationId = /* @__PURE__ */ signal<string | null>(null);
// Who the request being followed went to, when it isn't the usual destination (a mockup answers its own session).
const signalSearchingLabel = /* @__PURE__ */ signal<string | null>(null);

// A ready mockup opens the island once; after that it waits in the compact island until hidden or sent to code.
const markMockupOpened = (annotationId: string) => {
  const openedIds = readLocalStorage<Array<string>>(COMPANION_OPENED_MOCKUPS_STORAGE_KEY) ?? [];
  if (openedIds.includes(annotationId)) return false;
  saveLocalStorage(
    COMPANION_OPENED_MOCKUPS_STORAGE_KEY,
    [...openedIds, annotationId].slice(-COMPANION_OPENED_MOCKUPS_MAX),
  );
  return true;
};

// Ancho compacto al contenido: se mide la fila (max-content) y la isla anima hasta ese ancho.
const COMPACT_ROW_LEFT_PX = 54;
const COMPACT_ROW_RIGHT_PX = 12;
const COMPACT_MUSIC_CONTROLS_PX = 64;
const signalCompactRowWidth = /* @__PURE__ */ signal(0);
let compactRowObserver: ResizeObserver | null = null;
const observeCompactRow = (element: HTMLSpanElement | null) => {
  compactRowObserver?.disconnect();
  compactRowObserver = null;
  if (!element) {
    signalCompactRowWidth.value = 0;
    return;
  }
  const measure = () => {
    signalCompactRowWidth.value = Math.ceil(element.getBoundingClientRect().width);
  };
  compactRowObserver = new ResizeObserver(measure);
  compactRowObserver.observe(element);
  measure();
};

// El imán que toca según dónde se soltó el centro de la isla: tercios de la pantalla, y si cae en el centro
// manda el borde de arriba o el de abajo, el más cercano.
const dockFromPoint = (x: number, y: number): IslandDock => {
  const { width, height } = signalViewport.peek();
  const h: IslandDockH = x < width / 3 ? "left" : x > (width * 2) / 3 ? "right" : "center";
  let v: IslandDockV = y < height / 3 ? "top" : y > (height * 2) / 3 ? "bottom" : "middle";
  if (h === "center" && v === "middle") v = y < height / 2 ? "top" : "bottom";
  return { h, v };
};

const dockedPosition = (dock: IslandDock, width: number, height: number) => {
  const viewport = signalViewport.value;
  return {
    left: dock.h === "left" ? 0 : dock.h === "right" ? viewport.width - width : (viewport.width - width) / 2,
    top:
      dock.v === "top"
        ? COMPANION_ISLAND_TOP_PX
        : dock.v === "bottom"
          ? viewport.height - height
          : (viewport.height - height) / 2,
  };
};

// Pegada a una pared, el lado que la toca va recto y el resto redondo (como el notch arriba).
const dockedRadius = (dock: IslandDock, radius: number) => {
  const flatTop = dock.v === "top";
  const flatBottom = dock.v === "bottom";
  const flatLeft = dock.h === "left";
  const flatRight = dock.h === "right";
  const corner = (isFlat: boolean) => (isFlat ? "0" : `${radius}px`);
  return [
    corner(flatTop || flatLeft),
    corner(flatTop || flatRight),
    corner(flatBottom || flatRight),
    corner(flatBottom || flatLeft),
  ].join(" ");
};

const deriveView = (status: AgentationStatusSummary | null, isUnreachable: boolean): IslandView => {
  if (isUnreachable) return "error";
  if (!status) return "empty";
  if (status.kind === "waiting") return "question";
  if (status.kind === "done") return "finished";
  return "overview";
};

const collapse = () => {
  signalAutoClose.value = null;
  signalIsExpanded.value = false;
  signalChosenView.value = null;
  signalFinishedAnnotationId.value = null;
  signalMockupAnnotationId.value = null;
  signalSearchingLabel.value = null;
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
const IslandAgentationTools = ({ pendingCount, isCompact }: { pendingCount: number; isCompact: boolean }) => {
  const controls = useAgentationControls();
  return <AgentationControlsRow controls={controls} pendingCount={pendingCount} isCompact={isCompact} />;
};

// Last Workspaces scan switch seen (module-wide, so a remount of the island doesn't re-apply it).
let lastWorkspaceScan: boolean | null = null;

export const CompanionIsland = () => {
  useEffect(loadLocalCompanion, []);
  useEffect(() => pinIslandFromUrl(triggerCompanionEmote), []);
  useEffect(() => startWorkspacesPolling(), []);
  // Workspaces' header switch («Resaltar re-renders» for this workspace): applied when it changes there, so a toggle
  // made here on the page stays until the next change in Workspaces.
  // The first value only records where Workspaces stands, so the page's own toggle (saved in its storage) is never
  // forced back on; only a later flip in Workspaces reaches the page.
  const workspaceScan = signalWorkspaceLens.value?.scan;
  useEffect(() => {
    if (typeof workspaceScan !== "boolean" || workspaceScan === lastWorkspaceScan) return;
    const isFirst = lastWorkspaceScan === null;
    lastWorkspaceScan = workspaceScan;
    if (isFirst) return;
    if (!ReactScanInternals.instrumentation?.isPaused.value !== workspaceScan) toggleScanOutlines();
  }, [workspaceScan]);
  useEffect(() => startLoginAutofill(), []);
  useEffect(() => startLoginSavePrompt(), []);
  useEffect(() => {
    void loadAgentAvatars();
  }, []);
  const refIsland = useRef<HTMLDivElement>(null);
  const refSearchingId = useRef<{ id: string; since: number } | null>(null);
  const refAutoOpenedFor = useRef<string | null>(null);

  const status = signalAgentationStatus.value;
  const annotations = signalAgentationStatusAnnotations.value;
  const workspaceLens = signalWorkspaceLens.value;
  const workspaceMode = readWorkspaceIslandMode();
  const workspaceAttentionKey =
    workspaceMode === "permission"
      ? `permission:${workspaceLens?.permissions?.[0]?.id}`
      : workspaceMode === "finished" || workspaceMode === "error"
        ? `${workspaceMode}:${workspaceLens?.lastRun?.runId}`
        : null;
  const isUnreachable = signalIsAgentationUnreachable.value;
  const isExpanded = signalIsExpanded.value;
  const chosenView = signalChosenView.value;
  const localCompanion =
    signalCompanionCharacter.value === "local" ? signalLocalCompanion.value : null;
  const islandMode = signalIslandMode.value;
  const preview = signalCompanionPreview.value;
  const dock = signalIslandDock.value;
  const drag = signalIslandDrag.value;
  // La isla se ubica en px según el imán: al cambiar el tamaño de la ventana se recalcula.
  useEffect(() => {
    const handleResize = () => {
      signalViewport.value = { width: window.innerWidth, height: window.innerHeight };
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);
  const finishedAnnotationId = signalFinishedAnnotationId.value;
  const focusAnnotationId =
    chosenView === "finished" && finishedAnnotationId ? finishedAnnotationId : status?.annotationId;
  const focusAnnotation: AgentationAnnotation | undefined = focusAnnotationId
    ? annotations.find((annotation) => annotation.id === focusAnnotationId)
    : undefined;
  const dismissedMockupIds = signalDismissedMockups.value;
  const readyMockups = signalRecentMockups.value.filter(
    (annotation) => !dismissedMockupIds.includes(annotation.id),
  );
  const mockupAnnotationId = signalMockupAnnotationId.value;
  const readyMockup =
    (mockupAnnotationId &&
      (readyMockups.find((annotation) => annotation.id === mockupAnnotationId) ??
        annotations.find(
          (annotation) =>
            annotation.id === mockupAnnotationId && annotation.attributes?.enlaceMockup,
        ))) ||
    readyMockups[0];

  const newestReadyMockupId = readyMockups[0]?.id;
  useEffect(() => {
    if (!newestReadyMockupId || !markMockupOpened(newestReadyMockupId)) return;
    signalMockupAnnotationId.value = newestReadyMockupId;
    openView("mockup");
  }, [newestReadyMockupId]);

  // Questions and finished work open the island on their own, once per request; finished work closes again.
  const autoOpenKey =
    status && (status.kind === "waiting" || status.kind === "done")
      ? `${status.kind}:${status.annotationId ?? status.comment}`
      : null;
  useEffect(() => {
    if (!autoOpenKey || refAutoOpenedFor.current === autoOpenKey) return;
    refAutoOpenedFor.current = autoOpenKey;
    const isCompact = signalIslandNotice.peek() === "compact" || Boolean(signalWorkspaceLens.peek()?.islandCompact);
    if (!autoOpenKey.startsWith("done")) {
      if (isCompact) return;
      signalIsExpanded.value = true;
      signalChosenView.value = null;
      return;
    }
    const doneAnnotationId = signalAgentationStatus.peek()?.annotationId ?? null;
    const doneAnnotation = signalAgentationStatusAnnotations
      .peek()
      .find((annotation) => annotation.id === doneAnnotationId);
    // A finished mockup goes straight to its preview; it does not close by itself.
    if (doneAnnotationId && doneAnnotation?.attributes?.enlaceMockup) {
      signalIsExpanded.value = true;
      markMockupOpened(doneAnnotationId);
      signalMockupAnnotationId.value = doneAnnotationId;
      signalChosenView.value = "mockup";
      return;
    }
    signalFinishedAnnotationId.value = doneAnnotationId;
    // Compact notices: the island stays closed and the character's face says it; a click opens the detail.
    if (isCompact) return;
    signalIsExpanded.value = true;
    signalChosenView.value = "finished";
    signalAutoClose.value = {
      deadline: Date.now() + COMPANION_FINISHED_AUTO_CLOSE_MS,
      remainingMs: COMPANION_FINISHED_AUTO_CLOSE_MS,
    };
  }, [autoOpenKey]);

  const refWorkspaceOpenedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!workspaceAttentionKey || refWorkspaceOpenedFor.current === workspaceAttentionKey) return;
    refWorkspaceOpenedFor.current = workspaceAttentionKey;
    // Compact notices (here or in Workspaces' settings): the island stays closed and the character's face says it;
    // a click opens the detail.
    if (signalIslandNotice.peek() === "compact" || signalWorkspaceLens.peek()?.islandCompact) return;
    signalChosenView.value = "workspace";
    signalIsExpanded.value = true;
  }, [workspaceAttentionKey]);

  // The auto-close clock: ticks while it runs, closes at zero, and stops if the view changed meanwhile.
  const autoClose = signalAutoClose.value;
  const isAutoClosing = Boolean(autoClose);
  useEffect(() => {
    if (!isAutoClosing) return;
    const tickIntervalId = window.setInterval(() => {
      const current = signalAutoClose.peek();
      if (!current) return;
      const isFinishedShown =
        signalChosenView.peek() === "finished" || signalIslandSimulation.peek() === "finished";
      if (!isFinishedShown) {
        signalAutoClose.value = null;
        return;
      }
      if (!current.deadline) return;
      const remainingMs = current.deadline - Date.now();
      if (remainingMs <= 0) {
        signalAutoClose.value = null;
        simulateIslandView(null);
        collapse();
        return;
      }
      signalAutoClose.value = { deadline: current.deadline, remainingMs };
    }, AUTO_CLOSE_TICK_MS);
    return () => window.clearInterval(tickIntervalId);
  }, [isAutoClosing]);

  // Simulating "Terminó" runs the same clock, so the bar can be seen without a real request.
  const simulation = signalIslandSimulation.value;
  useEffect(() => {
    if (simulation !== "finished") return;
    signalAutoClose.value = {
      deadline: Date.now() + COMPANION_FINISHED_AUTO_CLOSE_MS,
      remainingMs: COMPANION_FINISHED_AUTO_CLOSE_MS,
    };
  }, [simulation]);

  // "Searching" lasts until Claude takes the request (or gives up after a while).
  useEffect(() => {
    const searching = refSearchingId.current;
    if (!searching || chosenView !== "searching") return;
    const isTaken = status?.annotationId === searching.id && status.kind !== "queued";
    const hasExpired = Date.now() - searching.since > COMPANION_SEARCHING_MAX_MS;
    if (isTaken || hasExpired) {
      refSearchingId.current = null;
      signalSearchingLabel.value = null;
      signalChosenView.value = null;
    }
  }, [status?.annotationId, status?.kind, chosenView]);

  useEffect(() => {
    if (!isExpanded) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") collapse();
    };
    const handlePointerDown = (event: PointerEvent) => {
      if (signalIsAnnotating.peek()) return;
      const eventPath = event.composedPath();
      if (!refIsland.current || eventPath.includes(refIsland.current)) return;
      // The capture and record menus open outside the island; using them shouldn't close it.
      const isInPopupMenu = eventPath.some(
        (pathTarget) => pathTarget instanceof Element && pathTarget.getAttribute("role") === "menu",
      );
      if (!isInPopupMenu && !isInLensPopover(event)) collapse();
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("pointerdown", handlePointerDown, true);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("pointerdown", handlePointerDown, true);
    };
  }, [isExpanded]);

  // With nothing going on, the character shows a cute mood now and then, and falls asleep if you're away.
  const isResting =
    !status && !isExpanded && !signalIslandSimulation.value && !signalCompanionPreview.value;
  useEffect(() => {
    if (!isResting) {
      signalIsAsleep.value = false;
      return;
    }
    let lastPresenceAt = Date.now();
    let moodTimeoutId = 0;
    const scheduleMood = () => {
      const gapMs =
        COMPANION_MOOD_MIN_GAP_MS +
        Math.random() * (COMPANION_MOOD_MAX_GAP_MS - COMPANION_MOOD_MIN_GAP_MS);
      moodTimeoutId = window.setTimeout(playMood, gapMs);
    };
    const playMood = () => {
      if (!document.hidden) {
        const mood = pickRestingMood(Date.now() - lastPresenceAt, COMPANION_ABSENCE_MS);
        if (mood === "sleepy") signalIsAsleep.value = true;
        getActiveCompanionEngine()?.triggerEmote?.(mood === "sleepy" ? "yawn" : mood);
        const count = mood === "sleepy" ? 3 : 2 + Math.round(Math.random());
        const [originX] = COMPACT_CHARACTER;
        signalMoodParticles.value = [
          ...signalMoodParticles.peek(),
          ...Array.from({ length: count }, (_, index) => ({
            id: nextParticleId++,
            mood,
            originX,
            originY: COMPANION_ISLAND_COMPACT_HEIGHT_PX - 2,
            index,
          })),
        ];
      }
      scheduleMood();
    };
    const handlePresence = () => {
      lastPresenceAt = Date.now();
      if (!signalIsAsleep.peek()) return;
      signalIsAsleep.value = false;
      getActiveCompanionEngine()?.squash?.();
    };
    window.addEventListener("pointermove", handlePresence, { passive: true });
    window.addEventListener("keydown", handlePresence);
    scheduleMood();
    return () => {
      window.clearTimeout(moodTimeoutId);
      window.removeEventListener("pointermove", handlePresence);
      window.removeEventListener("keydown", handlePresence);
    };
  }, [isResting]);

  // Every so often the island reminds you to drink water; the clock counts from your last "Listo, tomé".
  const waterMinutes = signalWaterReminder.value;
  useEffect(() => {
    if (!waterMinutes) {
      signalIsWaterTime.value = false;
      return;
    }
    if (!readLastWaterAt()) saveLastWaterAt(Date.now());
    const checkWater = () => {
      if (document.hidden || signalIsWaterTime.peek()) return;
      if (Date.now() - readLastWaterAt() < waterMinutes * 60000) return;
      signalIsWaterTime.value = true;
      window.setTimeout(
        () => getActiveCompanionEngine()?.triggerEmote?.("happy"),
        WATER_EMOTE_DELAY_MS,
      );
    };
    checkWater();
    const checkIntervalId = window.setInterval(checkWater, COMPANION_WATER_CHECK_MS);
    return () => window.clearInterval(checkIntervalId);
  }, [waterMinutes]);

  // A new annotation opens the island on its own, with the sessions it could go to.
  const quickOffer = signalQuickSend.value;
  const quickOfferId = quickOffer?.annotation.id;
  useEffect(() => {
    if (!quickOfferId) return;
    void loadKits();
    fetchClaudeAgents().then(
      (agents) => {
        signalOfferDestinations.value = agents
          .map((agent) => agent.name)
          .filter((name) => name !== ANY_AGENT);
      },
      () => {
        signalOfferDestinations.value = [];
      },
    );
  }, [quickOfferId]);

  const shadowRoot = document.getElementById(REACT_SCAN_ROOT_ID)?.shadowRoot;
  if (!shadowRoot || isEmbeddedInMobileLab() || !signalIsCompanionShown.value) return null;
  // While music plays, the island is its player, so it stays on screen even with no requests.
  const isMusicPlaying = signalIsMusicPlaying.value;
  // In "ask me" mode a new annotation offers the kits to send it with.
  const isAskingKit =
    Boolean(quickOffer) && signalKitMode.value === "preguntar" && signalKits.value.length > 0;
  const isHiddenByMode =
    islandMode === "never" ||
    (islandMode === "requests" && !status && !readyMockup && !isMusicPlaying && !workspaceMode);
  const simulatedView = ALL_VIEWS.find((viewName) => viewName === signalIslandSimulation.value);
  const hasOffer = Boolean(quickOffer) || simulatedView === "offer";
  const isWaterShown = signalIsWaterTime.value && !quickOffer && status?.kind !== "waiting";
  if (isHiddenByMode && !preview && !isExpanded && !simulatedView && !quickOffer && !isWaterShown)
    return null;

  const mood: IrisMood = status?.kind ?? "idle";
  // Being unreachable trumps whatever view was chosen: nothing in it would work.
  const view: IslandView = signalIsConfused.value
    ? "confused"
    : (simulatedView ??
      (quickOffer
        ? "offer"
        : isWaterShown
          ? "water"
          : workspaceMode === "permission"
            ? "workspace"
            : isUnreachable
              ? "error"
              : (chosenView ??
                (readyMockup && (!status || status.kind === "done")
                  ? "mockup"
                  : !status && workspaceMode && workspaceMode !== "offline"
                    ? "workspace"
                    : deriveView(status, isUnreachable)))));
  const engineState = signalIsConfused.value
    ? "dizzy"
    : isResting && signalIsAsleep.value
      ? "sleeping"
      : (preview?.state ??
        (simulatedView || quickOffer || isWaterShown
          ? (ENGINE_STATE_BY_VIEW[view] ?? "idle")
          : view === "searching"
            ? "searching"
            : view === "error"
              ? "error"
              : view === "workspace" && workspaceMode
                ? WORKSPACE_ENGINE_STATES[workspaceMode]
                : COMPANION_STATES[mood]));
  const previewIrisMood = IRIS_MOODS.find((irisMood) => irisMood === preview?.state);
  const destination = readSavedDestination();
  const destinationLabel =
    destination === ANY_AGENT ? "cualquier sesión" : getDestinationLabel(destination);
  const agentName = simulatedView ? "Wasin" : (status?.agentName ?? "Claude");
  // While simulating, the views show sample data instead of the real requests.
  const viewAnnotation = simulatedView
    ? simulatedView === "finished"
      ? SAMPLE_FINISHED
      : SAMPLE_ANNOTATION
    : focusAnnotation;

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
      const comment = `${text}${describeAttachments(attachments)}`;
      const created = signalIsForClaudeDesign.peek()
        ? await requestClaudeDesign(comment, destination)
        : await createAnnotation({
            comment,
            element: "Pedido desde la isla",
            elementPath: "isla",
            attributes: {
              destino: destination,
              enviadoEn: sentAt,
              modoEnvio: "ahora",
              tipo: "pedido",
            },
          });
      signalIsForClaudeDesign.value = false;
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

  // A pasted screenshot joins the request being written, without leaving the prompt.
  const pasteFiles = async (files: Array<File>) => {
    getActiveCompanionEngine()?.gulp?.();
    for (const file of files) {
      const namedFile =
        file.name && file.name !== "image.png"
          ? file
          : new File([file], `captura-${Date.now()}.${file.type.split("/")[1] || "png"}`, {
              type: file.type,
            });
      try {
        const attachment = await uploadAttachment(namedFile);
        signalAttachments.value = [...signalAttachments.peek(), attachment];
      } catch {
        openView("error");
        return;
      } finally {
        signalUpload.value = null;
      }
    }
  };

  // A press that moves becomes a drag; one that doesn't stays a click.
  const handlePointerDown = (event: PointerEvent) => {
    const target = event.target;
    if (event.button !== 0 || !(target instanceof Element)) return;
    if (target.closest("input") || (signalIsExpanded.peek() && target.closest("button"))) return;
    const rect = refIsland.current?.getBoundingClientRect();
    if (!rect) return;
    const start = { x: event.clientX, y: event.clientY, left: rect.left, top: rect.top };
    let isDragging = false;
    const handleMove = (moveEvent: PointerEvent) => {
      const deltaX = moveEvent.clientX - start.x;
      const deltaY = moveEvent.clientY - start.y;
      if (!isDragging && Math.hypot(deltaX, deltaY) < COMPANION_ISLAND_DRAG_THRESHOLD_PX) return;
      isDragging = true;
      const { width, height } = signalViewport.peek();
      signalIslandDrag.value = {
        left: Math.max(0, Math.min(width - rect.width, start.left + deltaX)),
        top: Math.max(0, Math.min(height - rect.height, start.top + deltaY)),
      };
    };
    const handleUp = () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      if (!isDragging) return;
      const dragged = signalIslandDrag.peek();
      const nextDock = dragged
        ? dockFromPoint(dragged.left + rect.width / 2, dragged.top + rect.height / 2)
        : signalIslandDock.peek();
      signalIslandDock.value = nextDock;
      signalIslandDrag.value = null;
      saveLocalStorage(ISLAND_DOCK_STORAGE_KEY, nextDock);
      const swallowClick = (clickEvent: Event) => clickEvent.stopPropagation();
      window.addEventListener("click", swallowClick, { capture: true, once: true });
    };
    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
  };

  const handleCompactClick = () => {
    signalChosenView.value = null;
    signalIsExpanded.value = true;
  };

  // The agent at work brings its own look; a color tried in the settings wins for a moment.
  const avatarColor =
    signalAvatarPreview.value ??
    (status?.agentName ? signalAgentAvatars.value[status.agentName] : null) ??
    null;

  // One character, always mounted: it travels and grows between its compact spot and each view's spot.
  const characterCanvas = localCompanion ? (
    <CompanionCanvas
      companion={localCompanion}
      engineState={engineState}
      size={COMPANION_CHARACTER_RESOLUTION_PX}
      bodyColor={avatarColor}
      onDizzy={handleDizzy}
    />
  ) : (
    <IrisCanvas mood={previewIrisMood ?? mood} size={COMPANION_CHARACTER_RESOLUTION_PX} />
  );

  const isAnnotating = signalIsAnnotating.value;
  const isOpen = isExpanded || isAnnotating || Boolean(simulatedView) || hasOffer || isWaterShown;
  const readViewLayout = (viewName: IslandView) =>
    viewName === "offer" && isAskingKit
      ? {
          ...ISLAND_VIEW_LAYOUTS.offer,
          height: ISLAND_VIEW_LAYOUTS.offer.height + OFFER_KIT_ROW_PX,
        }
      : ISLAND_VIEW_LAYOUTS[viewName];
  const layout = readViewLayout(view);
  // Compacta: Mochi a la izquierda, el chip del workspace con su punto de estado, lo que pasa en segundo plano y las
  // caritas del equipo a la derecha (mockup isla-compacta-ws, variante 3).
  const compactRightPx = isMusicPlaying ? COMPACT_MUSIC_CONTROLS_PX : COMPACT_ROW_RIGHT_PX;
  const isWorkspaceOffline = workspaceMode === "offline";
  const workspacePermission = workspaceLens?.permissions?.[0];
  const workspaceQuestion = workspacePermission?.questions?.[0]?.question;
  const workspaceRun = workspaceLens?.run && workspaceLens.run.state !== "idle" ? workspaceLens.run : null;
  const workspaceLastRun = workspaceLens?.lastRun;
  const workspacePending = workspaceLens?.pedidos?.pending ?? 0;
  const statusActivity = status ? readActivityLines(focusAnnotation).at(-1)?.texto : undefined;
  const statusQuestion = focusAnnotation ? readPendingQuestion(focusAnnotation) : "";
  const pluralQueue = (count: number) => (count === 1 ? "1 pedido en cola" : `${count} pedidos en cola`);
  const compactTone: WorkspaceIslandMode | "idle" =
    workspaceMode === "permission" || status?.kind === "waiting"
      ? "permission"
      : workspaceRun || status?.kind === "working"
        ? "working"
        : readyMockup || status?.kind === "done"
          ? "finished"
          : workspaceMode ?? "idle";
  const compactLine: IslandCompactLine | null = workspaceMode === "permission"
    ? workspaceQuestion
      ? { text: workspaceQuestion }
      : { text: "espera tu permiso", tone: "approval", detail: workspacePermission?.summary || undefined }
    : status?.kind === "waiting"
      ? { text: statusQuestion || "te preguntó algo", detail: status.agentName }
      : workspaceRun
        ? { text: workspaceRun.activity || workspaceRun.title || "trabajando", startedAt: workspaceRun.startedAt }
        : status?.kind === "working"
          ? {
              text: statusActivity || status.comment || "trabajando",
              detail: [status.agentName, status.queuedCount > 0 ? `+${status.queuedCount} en cola` : ""]
                .filter(Boolean)
                .join(" · ") || undefined,
            }
          : readyMockup && (!status || status.kind === "done")
            ? { text: "mockup listo", tone: "done", detail: readyMockup.comment || undefined }
            : status?.kind === "done"
              ? { text: "listo", tone: "done", detail: status.comment || undefined }
              : workspaceMode === "finished"
                ? {
                    text: "listo",
                    tone: "done",
                    detail: workspaceLastRun?.files
                      ? `${workspaceLastRun.files} ${workspaceLastRun.files === 1 ? "archivo" : "archivos"}`
                      : workspaceLastRun?.title || undefined,
                  }
                : workspaceMode === "error"
                  ? { text: "se detuvo", tone: "error", detail: workspaceLastRun?.errorText || workspaceLastRun?.title || undefined }
                  : status?.kind === "queued"
                    ? { text: pluralQueue(status.queuedCount) }
                    : workspacePending > 0 && workspaceLens?.workspace
                      ? { text: pluralQueue(workspacePending) }
                      : isMusicPlaying
                        ? {
                            text: getCurrentStation().name,
                            detail: signalIsMusicLoading.value ? "conectando…" : undefined,
                            isMusic: true,
                          }
                        : isWorkspaceOffline
                          ? { text: "sin conexión", tone: "error" }
                          : workspaceLens?.workspace
                            ? { text: "libre" }
                            : null;
  const compactChip = workspaceLens?.workspace
    ? {
        name: workspaceLens.workspace.name,
        isMuted: false,
        dotColor: WORKSPACE_RING_COLORS[compactTone],
        isPing: compactTone === "permission",
      }
    : isWorkspaceOffline
      ? { name: "Workspaces", isMuted: true, dotColor: WORKSPACE_RING_COLORS.offline, isPing: false }
      : null;
  // En cola, el punto queda gris (nada corre todavía); sin workspace no hay equipo.
  if (compactChip && !isWorkspaceOffline && compactTone === "idle" && (status?.kind === "queued" || workspacePending > 0))
    compactChip.dotColor = WORKSPACE_RING_COLORS.offline;
  const compactTeam = workspaceLens?.workspace ? signalWorkspaceTeam.value : [];
  const compactRowWidth = signalCompactRowWidth.value;
  const viewportWidth = signalViewport.value.width;
  const isNarrowViewport = viewportWidth > 0 && viewportWidth < COMPANION_ISLAND_NARROW_VIEWPORT_PX;
  const islandWidth = fitIslandWidth(
    isOpen
      ? COMPANION_ISLAND_EXPANDED_WIDTH_PX
      : compactRowWidth > 0
        ? Math.min(COMPANION_ISLAND_COMPACT_STATUS_WIDTH_PX, COMPACT_ROW_LEFT_PX + compactRowWidth + compactRightPx)
        : isMusicPlaying
          ? COMPACT_ROW_LEFT_PX + compactRightPx
          : COMPANION_ISLAND_COMPACT_IDLE_WIDTH_PX,
    viewportWidth,
  );
  const annotationBarHeight = isOpen && isAnnotating ? ANNOTATION_BAR_PX - ANNOTATION_BAR_OVERLAP_PX : 0;
  const islandHeight = isOpen ? layout.height + annotationBarHeight : COMPANION_ISLAND_COMPACT_HEIGHT_PX;
  const [centerX, fixedCenterY, bodySize] = isOpen ? layout.character : COMPACT_CHARACTER;
  const centerY =
    fixedCenterY ??
    ISLAND_HEADER_PX + (islandHeight - annotationBarHeight - ISLAND_HEADER_PX - ISLAND_CARD_INSET_PX) / 2;
  // The canvas leaves room around the body for badges and particles: Mochi's body is 60% of it, Iris's 84%.
  const characterBox = bodySize / (localCompanion ? 0.6 : 0.84);
  const glowColor =
    view === "workspace" && workspaceMode
      ? WORKSPACE_GLOW_COLORS[workspaceMode]
      : (GLOW_COLORS[view] ?? GLOW_COLORS.empty);
  // Arrastrando va pegada al dedo (sin transición de posición); suelta, salta al imán con el mismo resorte que
  // abre la isla, y al abrirse crece hacia el centro de la pantalla porque el borde que toca queda fijo.
  const islandPosition = drag ?? dockedPosition(dock, islandWidth, islandHeight);
  const positionTransition = drag
    ? ""
    : isOpen
      ? `, left 520ms ${SPRING}, top 520ms ${SPRING}`
      : `, left 420ms ${SPRING}, top 420ms ${SPRING}`;
  const sizeTransition = isOpen
    ? `width 520ms ${SPRING}, height 520ms ${SPRING}, border-radius 500ms ${SPRING}${positionTransition}`
    : `width 340ms ${CLOSING_EASE}, height 340ms ${CLOSING_EASE}, border-radius 300ms ease${positionTransition}`;
  const characterTransition = `left 520ms ${SPRING}, top 520ms ${SPRING}, width 520ms ${SPRING}, height 520ms ${SPRING}`;

  const tabs: Array<{ id: IslandView | null; label: string; icon: string }> = [
    {
      id: "music",
      label: "Música",
      icon: "icon-music",
    },
    {
      id: "settings",
      label: "Ajustes",
      icon: "icon-settings",
    },
  ];
  const pendingCount = annotations.filter((annotation) => annotation.status === "pending" && !annotation.attributes?.[BOARD_ATTRIBUTE]).length;
  const queuedRequests = simulatedView
    ? ["Ajustar el header", "Revisar el footer"]
    : annotations
        .map((annotation) => ({ annotation, workState: getWorkState(annotation, annotations) }))
        .filter(({ workState }) => workState?.kind === "queued")
        .sort(
          (first, second) =>
            (first.workState?.queuePosition ?? 0) - (second.workState?.queuePosition ?? 0),
        )
        .map(({ annotation }) => annotation.comment || "(sin comentario)");
  const mockupForView = simulatedView === "mockup" ? readSampleMockup() : readyMockup;
  const viewProps = {
    agentName,
    annotation: viewAnnotation,
    questionText: viewAnnotation ? readPendingQuestion(viewAnnotation) : "",
    questionOptions: viewAnnotation ? readQuestionOptions(viewAnnotation) : [],
    queuedCount: status?.queuedCount ?? 0,
    queuedRequests,
    destinationLabel: (view === "searching" && signalSearchingLabel.value) || destinationLabel,
    attachments: signalAttachments.value,
    upload: signalUpload.value,
    offer:
      simulatedView === "offer"
        ? {
            comment: "Haz más grande el botón de precios",
            destination: "Wasin",
            destinations: [{ value: "Wasin", label: "Wasin" }],
            kits: null,
            kitId: null,
          }
        : quickOffer
          ? {
              comment: quickOffer.annotation.comment ?? "",
              destination: quickOffer.destination,
              destinations: [
                { value: ANY_AGENT, label: "Cualquier sesión" },
                ...[...new Set([...signalOfferDestinations.value, quickOffer.destination])]
                  .filter((name) => name !== ANY_AGENT)
                  .map((name) => ({ value: name, label: name })),
              ],
              kits: isAskingKit
                ? signalKits.value.map((kit) => ({ value: kit.id, label: kit.nombre }))
                : null,
              kitId: quickOffer.kitId,
            }
          : null,
    onSendOffer: (deliveryMode: "ahora" | "cola") =>
      simulatedView ? simulateIslandView(null) : void sendQuickOffer(deliveryMode),
    onDismissOffer: () => (simulatedView ? simulateIslandView(null) : dismissQuickSend()),
    onChangeOfferDestination: setQuickSendDestination,
    onChangeOfferKit: setQuickSendKit,
    onPreviewOffer: () => {
      if (!quickOffer) return;
      signalRequestPreview.value = {
        annotationId: quickOffer.annotation.id,
        kitId: quickOffer.kitId,
        destination:
          quickOffer.destination === ANY_AGENT ? "cualquier sesión" : quickOffer.destination,
      };
    },
    onSendOfferToClaudeDesign: () =>
      simulatedView ? simulateIslandView(null) : void sendQuickOfferToClaudeDesign(),
    isForClaudeDesign: signalIsForClaudeDesign.value,
    onToggleClaudeDesign: () => {
      signalIsForClaudeDesign.value = !signalIsForClaudeDesign.peek();
    },
    onAnswer: (answer: string) =>
      simulatedView ? simulateIslandView(null) : void answerQuestion(answer),
    onSendRequest: (text: string) => void sendRequest(text),
    onAskAboutAttachments: () => openView("prompt"),
    onPasteFiles: (files: Array<File>) => void pasteFiles(files),
    onSendAttachmentsAsRequest: () => void sendRequest("Revisa estos archivos y dime qué ves."),
    onOpenThread: () => {
      if (focusAnnotation) signalThreadModalAnnotationId.value = focusAnnotation.id;
      collapse();
    },
    onOpenBoard: () => {
      signalIsWorkBoardOpen.value = true;
      collapse();
    },
    onCollapse: collapse,
    // «Pídele a Claude» opens the side chat (lens-chat-panel.tsx), where Agentation marks come in as attachments.
    onShowPrompt: () => {
      setLensChatOpen(true);
      collapse();
    },
    waterMinutes: waterMinutes || 60,
    onDrankWater: () => {
      if (simulatedView) {
        simulateIslandView(null);
        return;
      }
      saveLastWaterAt(Date.now());
      getActiveCompanionEngine()?.triggerEmote?.("proud");
      const [originX] = ISLAND_VIEW_LAYOUTS.water.character;
      signalMoodParticles.value = [
        ...signalMoodParticles.peek(),
        ...Array.from({ length: 7 }, (_, index) => ({
          id: nextParticleId++,
          mood: WATER_MOOD,
          originX,
          // From the character's middle, so the drops fall across the panel instead of under it.
          originY:
            ISLAND_HEADER_PX +
            (ISLAND_VIEW_LAYOUTS.water.height - ISLAND_HEADER_PX - ISLAND_CARD_INSET_PX) / 2,
          index,
        })),
      ];
      window.setTimeout(() => {
        signalIsWaterTime.value = false;
        collapse();
      }, WATER_CELEBRATION_MS);
    },
    onSnoozeWater: () => {
      if (simulatedView) {
        simulateIslandView(null);
        return;
      }
      saveLastWaterAt(Date.now() - (waterMinutes || 60) * 60000 + COMPANION_WATER_SNOOZE_MS);
      signalIsWaterTime.value = false;
      collapse();
    },
    // Apaga el recordatorio (lo mismo que «Apagado» en los ajustes de Mochi, donde se vuelve a prender).
    onMuteWater: () => {
      if (simulatedView) {
        simulateIslandView(null);
        return;
      }
      setWaterReminder(0);
      signalIsWaterTime.value = false;
      collapse();
    },
    onReleaseStuck: () => {
      if (focusAnnotation)
        void releaseStuckAnnotation(focusAnnotation).catch(() => openView("error"));
      collapse();
    },
  };

  const tabButtons = (
    <>
            {tabs.map((tab) => {
              const isActive =
                tab.id === null
                  ? !chosenView || !["prompt", "upload", "music", "settings"].includes(chosenView)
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
                      ? "bg-white/[0.14] text-white"
                      : "text-[#8b9099] hover:text-white hover:bg-white/10",
                  )}
                >
                  <Icon name={tab.icon} size={15} />
                </button>
              );
            })}
    </>
  );
  const islandTools = (
    <>
            <button
              type="button"
              aria-label="Editor visual"
              aria-pressed={signalIsInspecting.value}
              title="Editor visual: elige un elemento de la página y edita su CSS"
              onClick={() => {
                signalInspectToggleRequest.value += 1;
              }}
              className={cn(
                "flex items-center justify-center w-7 h-7 rounded-full transition-colors",
                signalIsInspecting.value ? "bg-[#8e61e3]/30 text-[#cdb8ff]" : "hover:text-white hover:bg-white/10",
              )}
            >
              <Icon name={signalIsInspecting.value ? "icon-pause" : "icon-play"} size={15} />
            </button>
            <CaptureButton isCompact />
            <RecordButton isCompact />
            <FeatureButton isCompact />
            <LensHistoryButton isCompact />
            <button
              type="button"
              aria-label="Vista móvil"
              aria-pressed={signalIsMobileStageOpen.value}
              title="Abrir en mobile-lab (Mayús+clic: vista móvil en esta pestaña)"
              onClick={(event) => {
                if (event.shiftKey || signalIsMobileStageOpen.value) {
                  signalIsMobileStageOpen.value = !signalIsMobileStageOpen.value;
                  return;
                }
                window.open(`${MOBILE_LAB_URL}/?url=${encodeURIComponent(window.location.href)}`, "react-scan-mobile-lab");
              }}
              className={cn(
                "flex items-center justify-center w-7 h-7 rounded-full transition-colors",
                signalIsMobileStageOpen.value ? "bg-[#8e61e3]/30 text-[#cdb8ff]" : "hover:text-white hover:bg-white/10",
              )}
            >
              <Icon name="icon-smartphone" size={14} />
            </button>
            {isMusicPlaying && (
              <button
                type="button"
                aria-label="Abrir el reproductor"
                title={`Abrir el reproductor · ${getCurrentStation().name}`}
                onClick={() => {
                  signalWidgetViews.value = { view: "music" };
                  collapse();
                }}
                className="flex items-center justify-center w-7 h-7 rounded-full hover:bg-white/10"
              >
                <MusicEqualizer />
              </button>
            )}
            <span className="flex items-center h-7 leading-none">
              <Toggle
                checked={!ReactScanInternals.instrumentation?.isPaused.value}
                onChange={(event: Event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  toggleScanOutlines();
                }}
                className="place-self-center"
                title="Resaltar re-renders"
              />
              {isNarrowViewport && <span className="ml-1.5 whitespace-nowrap text-[11.5px]">Re-renders</span>}
            </span>
            {ReactScanInternals.options.value.showFPS && <FPSMeter />}
    </>
  );

  return createPortal(
    <div
      ref={refIsland}
      id={COMPANION_ISLAND_ELEMENT_ID}
      onPointerDown={handlePointerDown}
      onMouseEnter={pauseAutoClose}
      onMouseLeave={resumeAutoClose}
      onDragOver={(event) => {
        event.preventDefault();
        if (signalChosenView.peek() !== "upload") openView("upload");
      }}
      onDrop={(event) => {
        event.preventDefault();
        void dropFiles(Array.from(event.dataTransfer?.files ?? []));
      }}
      className={cn(
        "fixed text-left pointer-events-auto select-none touch-none",
        isOpen ? "cursor-default" : "cursor-grab active:cursor-grabbing",
      )}
      style={{
        left: islandPosition.left,
        top: islandPosition.top,
        width: islandWidth,
        height: islandHeight,
        // Pegada a la pared, el lado que la toca va recto; mientras se arrastra flota, redonda entera.
        borderRadius: drag
          ? isOpen
            ? 30
            : COMPANION_ISLAND_COMPACT_HEIGHT_PX / 2
          : dockedRadius(dock, isOpen ? 30 : 16),
        transition: sizeTransition,
        zIndex: WORKING_OVERLAY_Z_INDEX + 1,
        fontFamily: ISLAND_FONT,
      }}
    >
      <div
        className="absolute inset-0 overflow-hidden bg-black"
        style={{
          borderRadius: "inherit",
          boxShadow: "0 18px 40px rgba(0, 0, 0, 0.45), inset 0 0 0 1px rgba(255, 255, 255, 0.06)",
        }}
      >
        {autoClose && view === "finished" && isOpen && (
          <span
            aria-hidden="true"
            className="absolute left-0 bottom-0 z-10 h-[3px] rounded-full"
            style={{
              width: `${(autoClose.remainingMs / COMPANION_FINISHED_AUTO_CLOSE_MS) * 100}%`,
              background: "rgba(52, 211, 153, 0.9)",
              transition: `width ${AUTO_CLOSE_TICK_MS}ms linear`,
            }}
          />
        )}
        <button
          type="button"
          tabIndex={isOpen ? -1 : 0}
          onClick={handleCompactClick}
          title="Abrir la isla · arrástrala para moverla"
          className="absolute inset-0 flex items-center font-mono text-[11px] text-left"
          style={{
            paddingLeft: COMPACT_ROW_LEFT_PX,
            paddingRight: compactRightPx,
            opacity: isOpen ? 0 : 1,
            pointerEvents: isOpen ? "none" : "auto",
            transition: `opacity ${isOpen ? 120 : 260}ms ease ${isOpen ? 0 : 160}ms`,
          }}
        >
          {(compactChip || compactLine || compactTeam.length > 0) && (
            <IslandCompactRow
              refRow={observeCompactRow}
              chip={compactChip}
              line={compactLine}
              team={compactTeam}
              maxWidth={COMPANION_ISLAND_COMPACT_STATUS_WIDTH_PX - COMPACT_ROW_LEFT_PX - compactRightPx}
            />
          )}
        </button>

        {isMusicPlaying && !isOpen && (
          <div className="absolute right-2 top-0 bottom-0 flex items-center gap-0.5">
            <button
              type="button"
              title="Pausar"
              aria-label="Pausar"
              onClick={pauseMusic}
              className="flex items-center justify-center w-6 h-6 rounded-full text-[#999] hover:text-white hover:bg-white/10"
            >
              <Icon name="icon-pause" size={11} />
            </button>
            <button
              type="button"
              title="Siguiente"
              aria-label="Siguiente"
              onClick={() => skipStation(1)}
              className="flex items-center justify-center w-6 h-6 rounded-full text-[#999] hover:text-white hover:bg-white/10"
            >
              <Icon name="icon-skip-forward" size={11} />
            </button>
          </div>
        )}

        <div
          className="absolute left-0 right-0 top-0 flex items-center justify-between px-4"
          style={{
            height: ISLAND_HEADER_PX - 2,
            opacity: isOpen ? 1 : 0,
            pointerEvents: isOpen ? "auto" : "none",
            transition: isOpen ? "opacity 300ms ease 160ms" : "opacity 150ms ease",
          }}
        >
          <div className="flex gap-1.5" role="tablist">
            {!isNarrowViewport && tabButtons}
          </div>
          <div className="flex items-center gap-2 text-[12px] text-[#8b9099]">
            {workspaceLens?.workspace && (
              <button
                type="button"
                title={`Workspaces · ${workspaceLens.workspace.name}`}
                onClick={() => openView("workspace")}
                className="flex items-center gap-1.5 h-7 pl-1 pr-2.5 rounded-full bg-white/[0.06] hover:bg-white/10 text-[#d6d8dc]"
              >
                <span aria-hidden="true" className="w-5 h-5 grid place-items-center">
                  <span
                    className={cn("w-2 h-2 rounded-full", workspaceMode === "working" && "animate-pulse")}
                    style={{
                      background: WORKSPACE_RING_COLORS[workspaceMode ?? "idle"],
                      boxShadow: `0 0 0 3px ${WORKSPACE_RING_COLORS[workspaceMode ?? "idle"]}33`,
                    }}
                  />
                </span>
                <b className={cn("font-semibold text-white", isNarrowViewport && "max-w-[96px] truncate")}>
                  {workspaceLens.workspace.name}
                </b>
                <span className="whitespace-nowrap text-[#8b9099]">· {WORKSPACE_STATE_LABELS[workspaceMode ?? "idle"]}</span>
              </button>
            )}
            {workspaceMode === "offline" && (
              <button
                type="button"
                onClick={() => openView("workspace")}
                className="flex items-center gap-1.5 h-7 px-2.5 rounded-full bg-white/[0.06] text-[#8b9099]"
              >
                <i className="w-1.5 h-1.5 rounded-full bg-[#6b6b6b]" />
                Workspaces sin conexión
              </button>
            )}
            {pendingCount > 0 && (
              <span className="tabular-nums whitespace-nowrap">
                {pendingCount === 1 ? "1 pendiente" : `${pendingCount} pendientes`}
              </span>
            )}
            <button
              type="button"
              aria-label="Anotar para agentes"
              aria-pressed={signalIsAnnotating.value}
              title="Anotar para agentes (Agentation · Ctrl+Shift+F)"
              onClick={toggleAnnotating}
              className={cn(
                "flex items-center justify-center w-7 h-7 rounded-full transition-colors",
                signalIsAnnotating.value
                  ? "bg-[#8e61e3]/30 text-[#cdb8ff]"
                  : "hover:text-white hover:bg-white/10",
              )}
            >
              <Icon name="icon-annotate" size={15} />
            </button>
            <button
              type="button"
              aria-label="Chat con Claude"
              aria-pressed={signalIsLensChatOpen.value}
              title="Chat con Claude (lo que marques con Agentation entra como adjunto)"
              onClick={() => setLensChatOpen(!signalIsLensChatOpen.value)}
              className={cn(
                "flex items-center justify-center w-7 h-7 rounded-full transition-colors",
                signalIsLensChatOpen.value ? "bg-[#d4f36b]/20 text-[#d4f36b]" : "hover:text-white hover:bg-white/10",
              )}
            >
              <Icon name="icon-send" size={14} />
            </button>
            {isNarrowViewport ? (
              <button
                type="button"
                aria-label="Más herramientas"
                aria-expanded={signalIsIslandMoreOpen.value}
                title="Más herramientas"
                onClick={() => (signalIsIslandMoreOpen.value = !signalIsIslandMoreOpen.value)}
                className={cn(
                  "flex items-center justify-center w-7 h-7 rounded-full transition-colors",
                  signalIsIslandMoreOpen.value ? "bg-white/[0.14] text-white" : "hover:text-white hover:bg-white/10",
                )}
              >
                <Icon name="icon-ellipsis" size={15} />
              </button>
            ) : (
              islandTools
            )}
          </div>
        </div>

        {isNarrowViewport && isOpen && signalIsIslandMoreOpen.value && (
          <>
            <button
              type="button"
              aria-label="Cerrar más herramientas"
              onClick={() => (signalIsIslandMoreOpen.value = false)}
              className="absolute inset-x-0 bottom-0 z-20 bg-black"
              style={{ top: ISLAND_HEADER_PX }}
            />
            <div
              role="menu"
              aria-label="Más herramientas"
              className="absolute left-3 right-3 z-30 flex flex-wrap items-center gap-1.5 rounded-2xl border border-white/10 bg-[#1b1c20] p-2 text-[12px] text-[#8b9099] shadow-[0_12px_28px_rgba(0,0,0,0.5)]"
              style={{ top: ISLAND_HEADER_PX + 8 }}
            >
              {tabButtons}
              <span className="w-px h-4 mx-0.5 bg-white/10" />
              {islandTools}
            </div>
          </>
        )}
        {/* Anotando: las herramientas de Agentation en una franja abajo, como un menú propio de la isla. */}
        <div
          role="toolbar"
          aria-label="Agentation"
          className="absolute left-0 right-0 bottom-0 flex items-center justify-center gap-0.5 pb-1 text-[#8b9099]"
          style={{
            height: ANNOTATION_BAR_PX,
            opacity: annotationBarHeight ? 1 : 0,
            pointerEvents: annotationBarHeight ? "auto" : "none",
            transition: annotationBarHeight ? "opacity 260ms ease 180ms" : "opacity 120ms ease",
          }}
        >
          {isAnnotating && (
            <>
              <span className="mr-2 flex items-center gap-1.5 text-[11.5px] font-medium text-[#cdb8ff]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#a78bfa] animate-pulse" />
                {!isNarrowViewport && "Anotando"}
              </span>
              <IslandAgentationTools
                pendingCount={annotations.filter((annotation) => !isCompletedAnnotation(annotation)).length}
                isCompact={isNarrowViewport}
              />
            </>
          )}
        </div>
        {ALL_VIEWS.map((viewName) => {
          const isOn = isOpen && viewName === view;
          const viewLayout = readViewLayout(viewName);
          return (
            <div
              key={viewName}
              aria-hidden={!isOn}
              className="absolute"
              style={{
                top: ISLAND_HEADER_PX,
                left: ISLAND_CARD_INSET_PX,
                right: ISLAND_CARD_INSET_PX,
                height: viewLayout.height - ISLAND_HEADER_PX - ISLAND_CARD_INSET_PX,
                opacity: isOn ? 1 : 0,
                filter: isOn ? "blur(0)" : "blur(8px)",
                transform: isOn ? "none" : "scale(0.97)",
                pointerEvents: isOn ? "auto" : "none",
                transition: isOn
                  ? `opacity 300ms ease 160ms, filter 300ms ease 160ms, transform 400ms ${SPRING} 120ms`
                  : "opacity 160ms ease, filter 160ms ease, transform 160ms ease",
              }}
            >
              <div
                className="absolute inset-0 overflow-hidden rounded-[20px] bg-[#141518]"
                style={{ border: "1px solid rgba(255, 255, 255, 0.035)" }}
              >
                <div className="absolute inset-0" style={{ background: viewLayout.wash }} />
                <div
                  className={cn(
                    "relative flex flex-col justify-center gap-2 h-full",
                    viewName === "settings" ? "py-2.5 pr-2.5" : "pr-[18px]",
                  )}
                  style={{
                    // Settings bring their own sidebar, with the character's spot inside it.
                    paddingLeft:
                      viewName === "settings"
                        ? ISLAND_CARD_INSET_PX
                        : viewLayout.character[0] +
                          viewLayout.character[2] / 2 +
                          24 -
                          ISLAND_CARD_INSET_PX,
                  }}
                >
                  {viewName === "workspace" ? (
                    <WorkspaceIslandPanel onCollapse={collapse} />
                  ) : viewName === "settings" ? (
                    <IslandSettingsPanel />
                  ) : viewName === "music" ? (
                    <IslandMusicPanel onOpenStations={collapse} />
                  ) : viewName === "mockup" ? (
                    isOpen &&
                    mockupForView && (
                      <IslandMockupPanel
                        annotation={mockupForView}
                        agentName={
                          mockupForView.attributes?.tomadoPor ??
                          mockupForView.attributes?.destino ??
                          "Claude"
                        }
                        isSample={simulatedView === "mockup"}
                        onDone={() => {
                          simulateIslandView(null);
                          collapse();
                        }}
                        onSent={(sentAnnotation, sentTo) => {
                          refSearchingId.current = { id: sentAnnotation.id, since: Date.now() };
                          signalMockupAnnotationId.value = null;
                          signalSearchingLabel.value =
                            sentTo === ANY_AGENT ? "cualquier sesión" : getDestinationLabel(sentTo);
                          openView("searching");
                        }}
                      />
                    )
                  ) : (
                    <IslandViewContent view={viewName} {...viewProps} />
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <RequestPreviewModal />
      <MoodParticles
        particles={signalMoodParticles.value}
        onDone={(particleId) => {
          signalMoodParticles.value = signalMoodParticles
            .peek()
            .filter((particle) => particle.id !== particleId);
        }}
      />
      <button
        type="button"
        aria-label={isOpen ? "Tocar al personaje" : "Abrir la isla"}
        title={isOpen ? "Tócalo… sin abusar" : "Abrir la isla"}
        onClick={() => (isOpen ? getActiveCompanionEngine()?.slap?.() : handleCompactClick())}
        className="absolute z-10 rounded-full"
        style={{
          left: centerX - characterBox / 2,
          top: centerY - characterBox / 2,
          width: characterBox,
          height: characterBox,
          transition: characterTransition,
        }}
      >
        <span
          aria-hidden="true"
          className="absolute rounded-full"
          style={{
            inset: "-18%",
            background: `radial-gradient(circle, ${glowColor} 0%, transparent 62%)`,
            opacity: isOpen ? 0.75 : 0.3,
            filter: "blur(6px)",
            transition: "opacity 500ms ease, background 500ms ease",
          }}
        />
        {characterCanvas}
      </button>
    </div>,
    shadowRoot,
  );
};
