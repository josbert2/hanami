import { signal, useSignal } from "@preact/signals";
import { createPortal } from "preact/compat";
import { useEffect, useRef } from "preact/hooks";
import { Icon } from "~web/components/icon";
import {
  AGENTATION_AFTER_CAPTURE_DELAY_MS,
  AGENTATION_POLL_MS,
  AGENTATION_RESOLVED_FLASH_MS,
  COMPANION_ISLAND_ELEMENT_ID,
  HOVER_EDITOR_TOOLBAR_GAP_PX,
  HOVER_EDITOR_TOOLTIP_OPEN_MS,
  HOVER_EDITOR_WIDGET_EASING,
  REACT_SCAN_ROOT_ID,
} from "~web/constants";
import { signalIsBottomBarHidden } from "~web/utils/companion-settings";
import {
  type AgentationControlState,
  clickAgentationControl,
  isAgentationFeedbackActive,
  readAgentationControl,
} from "~web/utils/agentation-bridge";
import {
  type AgentationAnnotation,
  type ClaudeAgent,
  fetchClaudeAgents,
  fetchPageAnnotations,
  isCompletedAnnotation,
} from "~web/utils/agentation-server";
import { type SoundEvent, playEventSound } from "~web/utils/agentation-sounds";
import {
  AFTER_CAPTURE_ATTRIBUTE,
  EDITOR_ORIGIN,
  ORIGIN_ATTRIBUTE,
  attachElementCapture,
} from "~web/utils/enrich-annotation";
import { enrichNewAnnotation } from "~web/utils/enrich-new-annotation";
import { consumeArmedBoard, sendAnnotationToBoard } from "~web/utils/board-delivery";
import { addAnnotationToLensChat } from "~web/utils/lens-chat";
import { offerQuickSend } from "~web/utils/quick-send";
import { readSavedDestination } from "./agentation-send-bar";
import { resetStyleEdits, resetStyleEditsWithin } from "~web/utils/style-edits";
import { findAnnotatedElement } from "~web/utils/find-annotated-element";
import { flashElement } from "~web/utils/flash-element";
import { cn } from "~web/utils/helpers";
import { isEmbeddedInMobileLab } from "~web/utils/is-embedded-in-mobile-lab";
import { signalIsAgentationHistoryOpen, signalIsAgentationSettingsOpen } from "~web/state";
import { signalAgentationStatusAnnotations } from "~web/utils/agentation-status";
import { AgentationSettings } from "./agentation-settings";
import { AgentationHistory } from "./agentation-history";
import { signalHiddenAnnotationIds } from "~web/utils/agentation-deletion";
import { cancelFrame, requestFrame } from "~web/utils/request-frame";

interface AgentationMenuProps {
  anchor: HTMLElement;
  onFeedbackEnded: () => void;
}

interface AgentationMenuItem {
  id: string;
  labels: Array<string>;
  title: string;
  icon: string;
  activeLabel?: string;
  activeIcon?: string;
  activeTitle?: string;
  hasSeparatorAfter?: boolean;
}

interface MenuPosition {
  left: number;
  bottom: number;
  // Set when the menu hangs below the companion island instead of sitting above the toolbar.
  top?: number;
  width: number;
}

const MENU_Z_INDEX = 124124124125;
const MENU_OFFSET_PX = 6;
const MENU_HEIGHT_PX = 36;
const HISTORY_PANEL_MIN_WIDTH_PX = 340;
const SETTINGS_PANEL_WIDTH_PX = 340;

const AGENTATION_MENU_ITEMS: Array<AgentationMenuItem> = [
  {
    id: "pause",
    labels: ["Pause animations", "Resume animations"],
    activeLabel: "Resume animations",
    title: "Pausar animaciones",
    icon: "icon-pause",
    activeIcon: "icon-play",
    activeTitle: "Reanudar animaciones",
    hasSeparatorAfter: true,
  },
  {
    id: "layout",
    labels: ["Layout mode", "Exit layout mode"],
    activeLabel: "Exit layout mode",
    title: "Modo layout",
    activeTitle: "Salir del modo layout",
    icon: "icon-layout",
  },
  {
    id: "markers",
    labels: ["Hide markers", "Show markers"],
    activeLabel: "Show markers",
    title: "Ocultar marcadores",
    icon: "icon-eye",
    activeIcon: "icon-eye-off",
    activeTitle: "Mostrar marcadores",
  },
  { id: "copy", labels: ["Copy feedback"], title: "Copiar feedback", icon: "icon-copy" },
  { id: "send", labels: ["Send Annotations"], title: "Enviar al agente", icon: "icon-send" },
  {
    id: "clear",
    labels: ["Clear all"],
    title: "Limpiar todo",
    icon: "icon-trash",
    hasSeparatorAfter: true,
  },
  { id: "settings", labels: ["Settings"], title: "Ajustes de Agentation", icon: "icon-settings" },
];

const readAllControls = () =>
  AGENTATION_MENU_ITEMS.map((menuItem) => readAgentationControl(menuItem.labels));

const isSameControls = (
  previous: Array<AgentationControlState>,
  next: Array<AgentationControlState>,
) =>
  previous.length === next.length &&
  previous.every(
    (previousControl, controlIndex) =>
      previousControl.isActive === next[controlIndex].isActive &&
      previousControl.isDisabled === next[controlIndex].isDisabled &&
      previousControl.matchedLabel === next[controlIndex].matchedLabel,
  );

// The history and settings panels open away from the menu's anchor: up from the toolbar, down from the island.
const readDialogEdge = (menuPosition: MenuPosition) =>
  menuPosition.top === undefined
    ? { bottom: menuPosition.bottom + MENU_HEIGHT_PX + MENU_OFFSET_PX }
    : { top: menuPosition.top + MENU_HEIGHT_PX + MENU_OFFSET_PX, maxHeight: "70vh", overflowY: "auto" as const };

// El historial y los ajustes salen pegados al botón que los abrió (abajo de él, o arriba si está en la mitad de
// abajo de la pantalla), centrados sobre él sin salirse de la ventana. Sin botón conocido, como antes.
const DIALOG_GAP_PX = 6;
const DIALOG_EDGE_PX = 8;
const signalDialogAnchor = /* @__PURE__ */ signal<DOMRect | null>(null);
const rememberDialogAnchor = (event: Event) => {
  if (event.currentTarget instanceof Element) signalDialogAnchor.value = event.currentTarget.getBoundingClientRect();
};
const anchoredDialogStyle = (width: number) => {
  const anchor = signalDialogAnchor.value;
  if (!anchor) return null;
  const left = Math.max(DIALOG_EDGE_PX, Math.min(anchor.left + anchor.width / 2 - width / 2, window.innerWidth - width - DIALOG_EDGE_PX));
  return anchor.top > window.innerHeight / 2
    ? { left, bottom: window.innerHeight - anchor.top + DIALOG_GAP_PX, maxHeight: anchor.top - DIALOG_GAP_PX - DIALOG_EDGE_PX }
    : { left, top: anchor.bottom + DIALOG_GAP_PX, maxHeight: window.innerHeight - anchor.bottom - DIALOG_GAP_PX - DIALOG_EDGE_PX };
};

// Inside the Lens app the lens toolbar is hidden (its tools live in the app's dock), so the menu takes its corner.
const EMBEDDED_MENU_INSET_PX = 20;
const computeMenuPosition = (anchor: HTMLElement, menuWidth: number): MenuPosition => {
  if (isEmbeddedInMobileLab()) {
    return {
      left: window.innerWidth - menuWidth - EMBEDDED_MENU_INSET_PX,
      bottom: EMBEDDED_MENU_INSET_PX,
      width: menuWidth,
    };
  }
  const islandElement = signalIsBottomBarHidden.peek()
    ? document.getElementById(REACT_SCAN_ROOT_ID)?.shadowRoot?.getElementById(COMPANION_ISLAND_ELEMENT_ID)
    : null;
  if (islandElement) {
    const islandRect = islandElement.getBoundingClientRect();
    const left = Math.max(
      HOVER_EDITOR_TOOLBAR_GAP_PX,
      Math.min(
        islandRect.left + (islandRect.width - menuWidth) / 2,
        window.innerWidth - menuWidth - HOVER_EDITOR_TOOLBAR_GAP_PX,
      ),
    );
    // Con la isla pegada abajo, el historial y los ajustes se abren hacia arriba (readDialogEdge suma el alto del menú).
    if (islandRect.top > window.innerHeight / 2) {
      return { left, bottom: window.innerHeight - islandRect.top - MENU_HEIGHT_PX, width: menuWidth };
    }
    const top = islandRect.bottom + MENU_OFFSET_PX;
    return {
      left: Math.max(
        HOVER_EDITOR_TOOLBAR_GAP_PX,
        Math.min(
          islandRect.left + (islandRect.width - menuWidth) / 2,
          window.innerWidth - menuWidth - HOVER_EDITOR_TOOLBAR_GAP_PX,
        ),
      ),
      top,
      bottom: window.innerHeight - top - MENU_HEIGHT_PX,
      width: menuWidth,
    };
  }
  const widgetElement = anchor.closest("#react-scan-toolbar") ?? anchor;
  const widgetRect = widgetElement.getBoundingClientRect();
  return {
    left: Math.max(
      HOVER_EDITOR_TOOLBAR_GAP_PX,
      Math.min(widgetRect.left, window.innerWidth - menuWidth - HOVER_EDITOR_TOOLBAR_GAP_PX),
    ),
    bottom: window.innerHeight - widgetRect.top + MENU_OFFSET_PX,
    width: Math.max(menuWidth, widgetRect.width),
  };
};

// HACK: the dev server needs a moment to hot-reload the agent's edit before the element reflects it.
// The editor's live preview is dropped first so the "after" capture shows the real code, not the preview.
const showResolvedChange = (annotation: AgentationAnnotation) =>
  window.setTimeout(() => {
    const annotatedElement = findAnnotatedElement(annotation);
    if (!annotatedElement) return;
    if (annotation.attributes?.[ORIGIN_ATTRIBUTE] === EDITOR_ORIGIN) resetStyleEdits();
    else resetStyleEditsWithin(annotatedElement);
    void attachElementCapture(annotation, AFTER_CAPTURE_ATTRIBUTE).finally(() =>
      flashElement(annotatedElement, "#3ecf8e", AGENTATION_RESOLVED_FLASH_MS),
    );
  }, AGENTATION_AFTER_CAPTURE_DELAY_MS);


interface AgentationControlsRowProps {
  controls: Array<AgentationControlState>;
  pendingCount: number;
  isCompact?: boolean;
}

// The Agentation tools (pause, layout, markers, copy, send, clear, settings, history): in the floating menu, or in
// the companion island's header while you annotate.
// On a narrow screen the strip keeps send and clear (plus history) and folds the rest behind «Más».
const COMPACT_MENU_ITEM_IDS = new Set(["send", "clear"]);
const signalIsCompactRowExpanded = /* @__PURE__ */ signal(false);

export const AgentationControlsRow = ({ controls, pendingCount, isCompact = false }: AgentationControlsRowProps) => (
  <>
    {isCompact && (
      <button
        type="button"
        title="Más herramientas de Agentation"
        aria-label="Más herramientas de Agentation"
        aria-expanded={signalIsCompactRowExpanded.value}
        onClick={() => (signalIsCompactRowExpanded.value = !signalIsCompactRowExpanded.value)}
        className={cn(
          "flex shrink-0 items-center justify-center w-8 h-7 rounded transition-colors",
          signalIsCompactRowExpanded.value
            ? "bg-[#8e61e3]/15 text-[#8e61e3]"
            : "text-[#ccc] hover:text-white hover:bg-[#1e1e1e]",
        )}
      >
        <Icon name="icon-ellipsis" size={15} />
      </button>
    )}
    {AGENTATION_MENU_ITEMS.map((menuItem, itemIndex) => {
      const control = controls[itemIndex];
      if (!control?.isAvailable) return null;
      if (isCompact && !signalIsCompactRowExpanded.value && !COMPACT_MENU_ITEM_IDS.has(menuItem.id)) return null;
      const isActive =
        menuItem.id === "settings"
          ? signalIsAgentationSettingsOpen.value
          : control.isActive || control.matchedLabel === menuItem.activeLabel;
      const title = isActive && menuItem.activeTitle ? menuItem.activeTitle : menuItem.title;
      const icon = isActive && menuItem.activeIcon ? menuItem.activeIcon : menuItem.icon;
      return (
        <div key={menuItem.id} className="flex shrink-0 items-center h-full">
          <button
            type="button"
            title={title}
            aria-label={title}
            aria-pressed={isActive}
            disabled={control.isDisabled}
            onClick={(event) => {
              if (menuItem.id !== "settings") {
                clickAgentationControl(menuItem.labels);
                return;
              }
              rememberDialogAnchor(event);
              signalIsAgentationHistoryOpen.value = false;
              signalIsAgentationSettingsOpen.value = !signalIsAgentationSettingsOpen.value;
            }}
            className={cn(
              "flex shrink-0 items-center justify-center w-8 h-7 rounded transition-colors",
              isActive
                ? "bg-[#8e61e3]/15 text-[#8e61e3]"
                : "text-[#ccc] hover:text-white hover:bg-[#1e1e1e]",
              "disabled:text-[#3a3a3a] disabled:hover:bg-transparent disabled:cursor-default",
            )}
          >
            <Icon name={icon} size={15} />
          </button>
          {menuItem.hasSeparatorAfter && <span className="w-px h-4 mx-1 shrink-0 bg-[#222]" />}
        </div>
      );
    })}
    <span className="w-px h-4 mx-1 shrink-0 bg-[#222]" />
    <button
      type="button"
      title="Historial de anotaciones"
      aria-label="Historial de anotaciones"
      aria-pressed={signalIsAgentationHistoryOpen.value}
      onClick={(event) => {
        rememberDialogAnchor(event);
        signalIsAgentationSettingsOpen.value = false;
        signalIsAgentationHistoryOpen.value = !signalIsAgentationHistoryOpen.value;
      }}
      className={cn(
        "relative flex shrink-0 items-center justify-center w-8 h-7 rounded transition-colors",
        signalIsAgentationHistoryOpen.value
          ? "bg-[#8e61e3]/15 text-[#8e61e3]"
          : "text-[#ccc] hover:text-white hover:bg-[#1e1e1e]",
      )}
    >
      <Icon name="icon-history" size={15} />
      {pendingCount > 0 && (
        <span className="absolute -top-1 -right-0.5 min-w-[14px] h-[14px] px-0.5 rounded-full bg-[#8e61e3] text-[9px] leading-[14px] text-white text-center">
          {pendingCount}
        </span>
      )}
    </button>
  </>
);

// Keeps the tools' on/off state in sync with Agentation's own (hidden) toolbar while it is mounted.
export const useAgentationControls = () => {
  const controls = useSignal<Array<AgentationControlState>>(readAllControls());
  useEffect(() => {
    let frameId = 0;
    const syncControls = () => {
      const nextControls = readAllControls();
      if (!isSameControls(controls.peek(), nextControls)) controls.value = nextControls;
      frameId = requestFrame(syncControls);
    };
    syncControls();
    return () => cancelFrame(frameId);
  }, []);
  return controls.value;
};

const AgentationMenuContent = ({ anchor, onFeedbackEnded }: AgentationMenuProps) => {
  const refMenu = useRef<HTMLDivElement>(null);
  const controls = useSignal<Array<AgentationControlState>>(readAllControls());
  const position = useSignal<MenuPosition | null>(null);
  const annotations = useSignal<Array<AgentationAnnotation>>([]);
  const isServerAvailable = useSignal(true);
  const agents = useSignal<Array<ClaudeAgent>>([]);

  useEffect(() => {
    const lastStatusById = new Map<string, string | undefined>();
    let isFirstFetch = true;
    let isDisposed = false;
    const pollServer = async () => {
      try {
        const [pageAnnotations, claudeAgents] = await Promise.all([
          fetchPageAnnotations(),
          fetchClaudeAgents(),
        ]);
        if (isDisposed) return;
        isServerAvailable.value = true;
        annotations.value = pageAnnotations;
        signalAgentationStatusAnnotations.value = pageAnnotations;
        agents.value = claudeAgents;
        const soundEvents = new Set<SoundEvent>();
        for (const annotation of pageAnnotations) {
          const isNewAnnotation = !lastStatusById.has(annotation.id);
          const didStatusChange = lastStatusById.get(annotation.id) !== annotation.status;
          lastStatusById.set(annotation.id, annotation.status);
          if (isFirstFetch) continue;
          if (didStatusChange && annotation.status === "resolved") {
            soundEvents.add("done");
            showResolvedChange(annotation);
          }
          if (didStatusChange && annotation.status === "acknowledged") soundEvents.add("working");
          if (isNewAnnotation) {
            const boardMode = consumeArmedBoard(annotation);
            const enriched = enrichNewAnnotation(annotation);
            if (boardMode === "chat") void enriched.then(() => addAnnotationToLensChat(annotation));
            else if (boardMode) void enriched.then(() => sendAnnotationToBoard(annotation, boardMode));
            else offerQuickSend(annotation, readSavedDestination());
          }
        }
        soundEvents.forEach(playEventSound);
        isFirstFetch = false;
      } catch {
        if (isDisposed) return;
        if (isServerAvailable.value) playEventSound("error");
        isServerAvailable.value = false;
      }
    };
    void pollServer();
    const pollIntervalId = window.setInterval(pollServer, AGENTATION_POLL_MS);
    return () => {
      isDisposed = true;
      window.clearInterval(pollIntervalId);
    };
  }, []);

  useEffect(() => {
    let frameId = 0;
    let hasSeenFeedbackActive = false;
    const syncWithAgentation = () => {
      const isFeedbackActive = isAgentationFeedbackActive();
      if (isFeedbackActive) hasSeenFeedbackActive = true;
      if (hasSeenFeedbackActive && !isFeedbackActive) {
        onFeedbackEnded();
        return;
      }
      const nextControls = readAllControls();
      if (!isSameControls(controls.peek(), nextControls)) controls.value = nextControls;
      const nextPosition = computeMenuPosition(anchor, refMenu.current?.scrollWidth ?? 0);
      const previousPosition = position.peek();
      if (
        previousPosition?.left !== nextPosition.left ||
        previousPosition?.bottom !== nextPosition.bottom ||
        previousPosition?.top !== nextPosition.top ||
        previousPosition?.width !== nextPosition.width
      ) {
        position.value = nextPosition;
      }
      frameId = requestFrame(syncWithAgentation);
    };
    syncWithAgentation();
    return () => cancelFrame(frameId);
  }, [anchor, onFeedbackEnded]);

  useEffect(() => {
    refMenu.current?.animate(
      [
        { opacity: 0, transform: "translateY(6px) scale(0.96)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: HOVER_EDITOR_TOOLTIP_OPEN_MS, easing: HOVER_EDITOR_WIDGET_EASING },
    );
  }, []);

  // Rows deleted from the history (still inside their undo window) stop counting right away.
  const pendingCount = annotations.value.filter(
    (annotation) =>
      !isCompletedAnnotation(annotation) && !signalHiddenAnnotationIds.value.has(annotation.id),
  ).length;

  return (
    <>
      {signalIsAgentationHistoryOpen.value && position.value && (
        <div
          role="dialog"
          aria-label="Historial de anotaciones"
          onPointerDown={(event) => event.stopPropagation()}
          className="lens-history fixed flex flex-col bg-[#202125] pointer-events-auto overflow-hidden"
          style={{
            ...(anchoredDialogStyle(Math.max(position.value.width, HISTORY_PANEL_MIN_WIDTH_PX)) ?? {
              left: position.value.left,
              ...readDialogEdge(position.value),
            }),
            width: Math.max(position.value.width, HISTORY_PANEL_MIN_WIDTH_PX),
            borderRadius: 16,
            boxShadow:
              "inset 0 1px 0 rgba(255,255,255,0.07), 0 0 0 1px rgba(255,255,255,0.06), 0 18px 50px -12px rgba(0,0,0,0.55), 0 4px 14px rgba(0,0,0,0.25)",
            zIndex: MENU_Z_INDEX,
            visibility: "visible",
          }}
        >
          <AgentationHistory
            annotations={annotations.value}
            agents={agents.value}
            isServerAvailable={isServerAvailable.value}
          />
        </div>
      )}
      {signalIsAgentationSettingsOpen.value && position.value && (
        <div
          role="dialog"
          aria-label="Ajustes de Agentation"
          onPointerDown={(event) => event.stopPropagation()}
          className="fixed flex flex-col bg-[#1e1f24] text-white pointer-events-auto overflow-hidden"
          style={{
            ...(anchoredDialogStyle(SETTINGS_PANEL_WIDTH_PX) ?? {
              left: position.value.left,
              ...readDialogEdge(position.value),
            }),
            width: SETTINGS_PANEL_WIDTH_PX,
            borderRadius: 16,
            boxShadow:
              "inset 0 1px 0 rgba(255,255,255,0.07), 0 0 0 1px rgba(255,255,255,0.06), 0 24px 60px -12px rgba(0,0,0,0.55), 0 4px 14px rgba(0,0,0,0.25)",
            zIndex: MENU_Z_INDEX,
            visibility: "visible",
          }}
        >
          <AgentationSettings isServerAvailable={isServerAvailable.value} />
        </div>
      )}
      <div
        ref={refMenu}
        role="toolbar"
        aria-label="Agentation"
        onPointerDown={(event) => event.stopPropagation()}
        className={cn(
          "fixed items-center justify-between gap-0.5 h-9 px-1.5 rounded-lg bg-[#0a0a0a] font-mono shadow-lg pointer-events-auto",
          signalIsBottomBarHidden.value ? "hidden" : "flex",
        )}
        style={{
          left: position.value?.left ?? -9999,
          ...(position.value?.top === undefined
            ? { bottom: position.value?.bottom ?? -9999 }
            : { top: position.value.top }),
          width: position.value?.width,
          border: "1px solid #222",
          zIndex: MENU_Z_INDEX,
          visibility: "visible",
          transformOrigin: "bottom left",
        }}
      >
        <AgentationControlsRow controls={controls.value} pendingCount={pendingCount} />
      </div>
    </>
  );
};

export const AgentationMenu = ({ anchor, onFeedbackEnded }: AgentationMenuProps) => {
  const rootNode = anchor.getRootNode();
  if (!(rootNode instanceof ShadowRoot)) return null;
  return createPortal(
    <AgentationMenuContent anchor={anchor} onFeedbackEnded={onFeedbackEnded} />,
    rootNode,
  );
};
