import type { SurfaceId } from "./side-panel-types";

export const SURFACE_STORAGE_KEY = "lens-ws-surface";
export const OPEN_SURFACES_STORAGE_KEY = "lens-ws-open-surfaces";
export const DEV_WIDTH_STORAGE_KEY = "lens-ws-dev-width";
export const KEYS_STORAGE_KEY = "lens-ws-keys";

export const DEV_WIDTH_MIN_PX = 320;
export const DEV_WIDTH_MAX_PX = 900;
export const SURFACE_TAB_SCROLL_MARGIN_PX = 8;
export const MOCKUP_TAB_SCROLL_MARGIN_PX = 12;

export const SURFACE_TITLES: Record<SurfaceId | "menu", string> = {
  menu: "Superficies",
  browser: "Navegador",
  terminal: "Terminal",
  files: "Archivos",
  diff: "Diff",
  agents: "Agentes",
  device: "Dispositivo",
  github: "GitHub",
  mockups: "Mockups",
  references: "Referencias",
  history: "Historial",
  music: "Música",
  water: "Agua",
  video: "Video",
  bot: "Bot",
};

export const SURFACE_KEYS: Record<string, SurfaceId> = {
  b: "browser",
  t: "terminal",
  f: "files",
  d: "diff",
  a: "agents",
  m: "device",
  g: "github",
  k: "mockups",
  r: "references",
  h: "history",
  u: "music",
  w: "water",
  v: "video",
};
export const TOGGLE_DEV_ACTION_ID = "toggleDev";
export const TOGGLE_DEV_DEFAULT_BINDING = "Mod+J";

// Terminal colors and titles are ANSI escapes: matching their control characters is the point.
// oxlint-disable-next-line no-control-regex
export const ANSI_PATTERN = /\x1b\[[0-9;?]*[ -/]*[@-~]|\x1b\][^\x07]*\x07/g;
export const TERMINAL_OUTPUT_LIMIT_CHARS = 120_000;
export const TERMINAL_ASK_LINES = 40;
export const TERMINAL_STICK_SLACK_PX = 40;
export const TERMINAL_FALLBACK_COMMAND = "npm run dev";
export const VITE_DEFAULT_PORT_MARK = ":5173";

export const DIFF_FLASH_MS = 1200;
export const BYTES_PER_KILOBYTE = 1024;
export const PUBLISH_FILES_SHOWN = 8;
export const MOCKUP_PREVIEW_WIDTH_PX = 1280;
export const REFERENCE_GHOST_CARDS = 6;
export const SECOND_MS = 1000;

export const GH_STATE_LABELS: Record<string, string> = {
  OPEN: "Abierto",
  DRAFT: "Borrador",
  MERGED: "Mergeado",
  CLOSED: "Cerrado",
};
export const GH_CHECK_LABELS: Record<string, string> = {
  success: "checks ✓",
  failure: "checks ✗",
  pending: "checks en curso",
};
export const MOCKUP_MODE_LABELS: Record<string, string> = {
  rediseno: "Rediseño",
  variantes: "3 variantes",
  estados: "Estados",
  tamanos: "Tamaños",
};
export const MOCKUP_VARIANTS = ["Variante 1", "Variante 2", "Variante 3"];
export const REFERENCE_PLATFORMS: [string, string][] = [
  ["", "Todas"],
  ["ios", "Apps iOS"],
  ["sites", "Sitios"],
];
export const RUN_STATE_TO_MOCHI: Record<string, string> = {
  working: "working",
  approval: "approval",
  finished: "finished",
  error: "error",
};
