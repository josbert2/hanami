import type { DeckMetrics, EdgeSettings, PaletteId } from "./edgenotes-types";

export const NOTES_KEY = "lens-ws-notes";
export const SETTINGS_KEY = "lens-ws-edgenotes";
export const SORT_KEY = "lens-ws-notes-sort";
export const DONE_KEY = "lens-ws-notes-done";
export const SEEN_KEY = "lens-ws-notes-seen-v1";

export const DEFAULT_EDGE_SETTINGS: EdgeSettings = { enabled: false, side: "right", palette: "pastel", compact: false };

export const EDGE_PALETTES: Record<PaletteId, string[]> = {
  pastel: ["#BFDDF6", "#A9E6C6", "#DCD2F5", "#F5DE4E", "#F9C9DB", "#FBD8B4"],
  vivo: ["#7FC4F5", "#63D9A0", "#B79CF0", "#F5C518", "#F58BAE", "#F5A65B"],
  noche: ["#3D5A73", "#3B6B57", "#4E4470", "#6E6234", "#6E3F52", "#6E5238"],
};
export const PALETTE_IDS: PaletteId[] = ["pastel", "vivo", "noche"];
export const EDGE_COLOR_NAMES = ["Azul", "Verde", "Violeta", "Amarillo", "Rosa", "Naranja"];
export const EDGE_COLOR_COUNT = 6;

export const OLD_WELCOME_BODY = "Acerca el mouse al borde para abrir tus notas.\nClic derecho para fijar, cambiar el color o borrar.";
export const WELCOME_BODY =
  "Acerca el mouse al borde para abrir tus notas.\nCon ✓ la marcas cumplida y pasa al historial (el reloj, junto al +).\nLas flechas ordenan por últimas editadas.\nClic derecho para fijar, cambiar el color o borrar.";

export const PROBE_WIDTH_PX = 18;
export const LIVE_PAD_PX = 14;
export const EDGE_NEAR_SLACK_PX = 60;
export const OUTSIDE_SLACK_PX = 10;
export const VIEWPORT_MARGIN_PX = 24;
export const DRAG_THRESHOLD_PX = 6;
export const WHEEL_PROBE_INSET_PX = 1;
export const DOCK_MAX_PX = 30;
export const DOCK_SPREAD_PITCHES = 1.7;
export const DOCK_PULL_MAX_PX = 6;
export const DOCK_PULL_FACTOR = 0.05;
export const FLIP_MIN_DELTA_PX = 1;

export const SAVE_DEBOUNCE_MS = 250;
export const NEW_GRACE_MS = 1000;
export const STAGGER_STEP_MS = 45;
export const STAGGER_BASE_MS = 450;
export const TOAST_LIFETIME_MS = 10_000;
export const TOAST_HIDE_MS = 200;
export const SETTINGS_NEW_NOTE_DELAY_MS = 60;

export const CONTEXT_MENU_WIDTH_PX = 200;
export const CONTEXT_MENU_HEIGHT_PX = 190;
export const CONTEXT_MENU_MARGIN_PX = 8;

export const DEFAULT_DECK_METRICS: DeckMetrics = { tabWidth: 34, tabHeight: 92, gap: 4, cardHeight: 210 };
