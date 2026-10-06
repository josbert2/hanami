import type { OfficeStatus } from "./office-types";

export const OFFICE_MODE_KEY = "lens-ws-office-mode";
export const SALAS_THEME_KEY = "lens-ws-office-theme";
export const MAP_THEME_KEY = "lens-ws-office-map-theme";
export const MAP_LAYOUT_KEY = "lens-ws-office-layout";
export const DECOR_KEY = "lens-ws-office-decor";

export const OFFICE_TICK_MS = 1000;
export const RECENT_RUN_MS = 2 * 60 * 1000;
export const FEED_LIMIT = 6;
export const BUBBLE_MAX_CHARS = 48;
export const DEFAULT_STAGE_WIDTH_PX = 1100;
export const SNAPSHOT_ATTEMPTS = 10;
export const SNAPSHOT_RETRY_MS = 300;
export const DECOR_SEARCH_DEBOUNCE_MS = 150;
export const DECOR_SHOWN_LIMIT = 90;
export const DECOR_MAX_W_PX = 256;
export const DECOR_MAX_H_PX = 288;

export const SALAS_PIXEL = 3;
export const SALAS_ROOM_W = 300;
export const SALAS_ROOM_H = 210;
export const SALAS_GAP = 18;
export const SALAS_WALL_H = 70;
export const SALAS_OCIO_W = 260;
export const SALAS_WALK_SPEED_PX_S = 70;
export const SALAS_MIN_WALK_MS = 300;
export const SALAS_WALK_START_PX = 4;
export const SALAS_FACING_SLACK_PX = 2;
export const WANDER_MIN_MS = 5000;
export const WANDER_MAX_MS = 11000;
export const NAP_CHANCE = 0.35;
export const GATHER_SCALE = 1.5;

export const MAP_TILE = 32;
export const MAP_ROOM_W = 12;
export const MAP_ROOM_H = 9;
export const MAP_WALL_ROWS = 2;
export const MAP_CORRIDOR = 3;
export const MAP_MARGIN = 4;
export const MAP_COMMON_H = 8;
export const MAP_FRAME_MS = 140;
export const MAP_WALK_TILES_S = 2.6;
export const MAP_MAX_STEP_S = 0.05;
export const MAP_MIN_SCALE = 0.6;
export const MAP_MAX_SCALE = 1.25;
export const MAP_STAGE_PADDING_PX = 8;
export const MAP_DANCE_MS = 12000;
export const MAP_HOP_PERIOD_MS = 220;
export const MAP_HOP_PX = 4;

export const STATUS_COLORS: Record<OfficeStatus, string> = {
  working: "#3b9eff",
  approval: "#f5a524",
  question: "#f5a524",
  finished: "#3dd68c",
  error: "#ff5a5f",
  idle: "#a78bfa",
};
export const STATUS_WORDS: Record<OfficeStatus, string> = {
  working: "trabajando",
  approval: "te necesita",
  question: "te pregunta",
  finished: "terminó",
  error: "se trabó",
  idle: "libre",
};
export const BUBBLE_TONES: Partial<Record<OfficeStatus, string>> = {
  approval: "warn",
  question: "warn",
  finished: "ok",
  error: "err",
};
export const NOTE_COLORS = ["#ffe08a", "#bfe3ff", "#f9c9db", "#a9e6c6", "#dcd2f5"];
export const OCIO_COLOR = "#a78bfa";
export const ERROR_COLOR = "#ff5a5f";
export const OFFICE_MODES: [string, string][] = [
  ["mapa", "Mapa"],
  ["salas", "Salas"],
];
export const LEGEND: [string, string][] = [
  ["#3b9eff", "trabaja"],
  ["#f5a524", "te necesita"],
  ["#3dd68c", "terminó"],
  ["#a78bfa", "libre"],
];
export const DECOR_CHIPS: [string, string][] = [
  ["", "Todo"],
  ["plant", "Plantas"],
  ["couch|sofa|armchair|chair", "Asientos"],
  ["desk|table", "Mesas"],
  ["rug", "Alfombras"],
  ["lamp|light|lantern", "Luces"],
  ["shelf|bookcase", "Libreros"],
  ["arcade|piano|jukebox|tv|game", "Juegos"],
  ["tree|bush|flower|pond", "Exterior"],
];
