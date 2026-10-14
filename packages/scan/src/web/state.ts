import { signal } from "@preact/signals";
import {
  LOCALSTORAGE_KEY,
  LOCALSTORAGE_COLLAPSED_KEY,
  MIN_CONTAINER_WIDTH,
  MIN_SIZE,
  SAFE_AREA,
} from "./constants";
import { IS_CLIENT } from "./utils/constants";
import { readLocalStorage, saveLocalStorage } from "./utils/helpers";
import { getSafeArea } from "./utils/safe-area";
import type { CollapsedPosition, Corner, WidgetConfig, WidgetSettings } from "./widget/types";
import type { AgentationDetailLevel } from "./utils/agentation-bridge";
import type { AgentationAnnotation } from "./utils/agentation-server";

export interface OutputPreviewRequest {
  annotation: AgentationAnnotation;
  detailLevel: AgentationDetailLevel;
}

export const signalOutputPreview = /* @__PURE__ */ signal<OutputPreviewRequest | null>(null);

export const signalMockupRequestTarget = /* @__PURE__ */ signal<Element | null>(null);
export const signalSaveComponentTarget = /* @__PURE__ */ signal<Element | null>(null);

export const signalIsWorkBoardOpen = /* @__PURE__ */ signal(false);

export const signalThreadModalAnnotationId = /* @__PURE__ */ signal<string | null>(null);

export const signalIsSettingsOpen = /* @__PURE__ */ signal(false);
export const signalIsPlaying = /* @__PURE__ */ signal(false);
export const signalIsAnnotating = /* @__PURE__ */ signal(false);
export const signalIsAgentationMenuOpen = /* @__PURE__ */ signal(false);
export const signalIsAgentationHistoryOpen = /* @__PURE__ */ signal(false);
export const signalIsAgentationSettingsOpen = /* @__PURE__ */ signal(false);

export interface EditorTarget {
  element: Element;
  box: { top: number; left: number; width: number; height: number };
}

export type EditorTab = "design" | "code" | "html" | "chat";

export interface EditorCommands {
  selectElement: (element: Element) => void;
}

export const signalIsElementPinned = /* @__PURE__ */ signal(false);
export const signalIsEditorLocked = /* @__PURE__ */ signal(false);
// The editor's zoom: the page (not Lens, which lives outside <body>) shown bigger around the chosen element.
export const signalEditorZoom = /* @__PURE__ */ signal(1);
export const signalIsInspectPaused = /* @__PURE__ */ signal(false);
export const signalEditorTab = /* @__PURE__ */ signal<EditorTab>("design");

// HACK: the hover editor owns the hovered-element ref; it registers this on mount so the widget view can drive selection.
export const editorCommands: EditorCommands = { selectElement: () => {} };
export const signalEditorTarget = /* @__PURE__ */ signal<EditorTarget | null>(null);
export const signalRefWidget = /* @__PURE__ */ signal<HTMLDivElement | null>(null);

// Use the raw SAFE_AREA constant (not getSafeArea()) here: this runs at
// module-init time, before any user has called scan() with options.
export const getDefaultWidgetConfig = (): WidgetConfig => ({
  corner: "bottom-right" satisfies Corner,
  dimensions: {
    isFullWidth: false,
    isFullHeight: false,
    width: MIN_SIZE.width,
    height: MIN_SIZE.height,
    position: { x: SAFE_AREA, y: SAFE_AREA },
  },
  lastDimensions: {
    isFullWidth: false,
    isFullHeight: false,
    width: MIN_SIZE.width,
    height: MIN_SIZE.height,
    position: { x: SAFE_AREA, y: SAFE_AREA },
  },
  componentsTree: {
    width: MIN_CONTAINER_WIDTH,
  },
});

// Deprecated alias kept for one minor version to avoid breaking downstream
// imports of the pre-refactor `defaultWidgetConfig` const.
/** @deprecated use {@link getDefaultWidgetConfig} */
export const defaultWidgetConfig: WidgetConfig = getDefaultWidgetConfig();

const getInitialWidgetConfig = (): WidgetConfig => {
  const defaults = getDefaultWidgetConfig();
  const stored = readLocalStorage<WidgetSettings>(LOCALSTORAGE_KEY);
  if (!stored) {
    saveLocalStorage(LOCALSTORAGE_KEY, {
      corner: defaults.corner,
      dimensions: defaults.dimensions,
      lastDimensions: defaults.lastDimensions,
      componentsTree: defaults.componentsTree,
    });

    return defaults;
  }

  return {
    corner: stored.corner ?? defaults.corner,
    dimensions: stored.dimensions ?? defaults.dimensions,

    lastDimensions: stored.lastDimensions ?? stored.dimensions ?? defaults.lastDimensions,
    componentsTree: stored.componentsTree ?? defaults.componentsTree,
  };
};

export const signalWidget = signal<WidgetConfig>(getInitialWidgetConfig());

export const updateDimensions = (): void => {
  if (!IS_CLIENT) return;

  const { dimensions } = signalWidget.value;
  const { width, height, position } = dimensions;
  const safeArea = getSafeArea();

  signalWidget.value = {
    ...signalWidget.value,
    dimensions: {
      isFullWidth: width >= window.innerWidth - safeArea.left - safeArea.right,
      isFullHeight: height >= window.innerHeight - safeArea.top - safeArea.bottom,
      width,
      height,
      position,
    },
  };
};

export type WidgetStates =
  | {
      view: "none";
    }
  | {
      view: "inspector";
      // extra params
    }
  // | {
  //     view: 'settings';
  //     // extra params
  //   }
  | {
      view: "notifications";
      // extra params
    }
  | {
      view: "editor";
    }
  | {
      view: "music";
    };
// | {
//     view: 'summary';
//     // extra params
//   };
// The island's inspector button: it asks (a growing counter) and the toolbar, which owns the inspector, answers; the
// toolbar also says whether it's on, for the button's pressed look.
export const signalInspectToggleRequest = signal(0);
export const signalIsInspecting = signal(false);

export const signalWidgetViews = signal<WidgetStates>({
  view: "none",
});

// The toolbar's notification events and the ones already seen, shared so the island's bell counts the same.
export const signalNotificationEvents = /* @__PURE__ */ signal<
  Array<{ id: string; isSevere: boolean }>
>([]);
export const signalSeenNotificationIds = /* @__PURE__ */ signal<Array<string>>([]);

const storedCollapsed = readLocalStorage<CollapsedPosition | null>(LOCALSTORAGE_COLLAPSED_KEY);
export const signalWidgetCollapsed =
  /* @__PURE__ */ signal<CollapsedPosition | null>(storedCollapsed ?? null);
