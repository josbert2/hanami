export const AFK_STORAGE_KEY = "lens-ws-afk";

export const AFK_TEMPLATES: Record<string, string> = { mochi3d: "Mochi 3D", noche: "Noche", aurora: "Aurora", tarjeta: "Tarjeta", paseo: "Paseo", pecera: "Pecera", minimal: "Mínimo", fondo: "Fondo animado" };
export const AFK_PALETTES: Record<string, string> = { bosque: "Bosque", medianoche: "Medianoche", atardecer: "Atardecer", grafito: "Grafito" };
export const AFK_MOCHI_COLORS: [string, string][] = [
  ["", "Original"],
  ["#ffd6e0", "Rosa"],
  ["#ffe8a3", "Amarillo"],
  ["#bfe3ff", "Celeste"],
  ["#d9c8ff", "Lila"],
  ["#c6f432", "Lima"],
  ["#ffffff", "Blanco"],
];
export const AFK_MINUTE_OPTIONS = [2, 5, 10, 15, 30];
export const AFK_WALK_LINES = ["¿Sigues ahí?", "Te guardo el lugar.", "Claude sigue en lo suyo.", "No estaba durmiendo, eh.", "¿Fuiste por agua?", "Aquí te espero."];

export const AFK_3D_TEMPLATE = "mochi3d";
export const AFK_FALLBACK_TEMPLATE = "aurora";

export const MINUTE_MS = 60_000;
export const AFK_CHECK_MS = 5000;
export const AFK_TICK_MS = 4000;
export const AFK_WAKE_MOVE_PX = 40;
export const AFK_MESSAGE_MAX_LENGTH = 60;
export const AFK_ACTIVITY_LIMIT = 4;
export const AFK_LINE_CHANCE_DIVISOR = 3;

export const AFK_PREVIEW_WIDTH_PX = 960;
export const AFK_PREVIEW_FALLBACK_SCALE = 0.3;
export const AFK_PREVIEW_AWAY_MINUTES = 27;
export const AFK_PREVIEW_FINISHED_MINUTES_AGO = 14;

export const AFK_SCREEN_PIXEL_RATIO = 1.5;
export const AFK_PREVIEW_PIXEL_RATIO = 1;

export const AFK_WORKING_COLOR = "#3b9eff";
export const AFK_WAITING_COLOR = "#DEDAF4";
export const AFK_FINISHED_COLOR = "#3dd68c";
export const AFK_ERROR_COLOR = "#ff5a5f";

// The deterministic sprinkles (stars, fireflies, bubbles) of the legacy afkScatter: same layout every render.
export const SCATTER_MULTIPLIER_X = 9301;
export const SCATTER_OFFSET_X = 49297;
export const SCATTER_MODULUS_X = 233280;
export const SCATTER_MULTIPLIER_Y = 4253;
export const SCATTER_OFFSET_Y = 1931;
export const SCATTER_MODULUS_Y = 104729;
export const SCATTER_INDEX_SHIFT_Y = 7;

export const AFK_STARS = { count: 46, seed: 3, skyPercent: 62, delaySeconds: 5, bigEvery: 7, mediumEvery: 3, bigPx: 3, mediumPx: 2, smallPx: 1 };
export const AFK_FLIES = { count: 12, seed: 11, leftStartPercent: 10, leftSpanPercent: 80, topStartPercent: 58, topSpanPercent: 30, delaySpanSeconds: 9, durationBaseSeconds: 6, durationSpanSeconds: 6 };
export const AFK_BUBBLES = { count: 18, seed: 7, sizeBasePx: 4, sizeSpanPx: 12, durationBaseSeconds: 7, durationSpanSeconds: 8, delaySpanSeconds: 12 };
export const AFK_MOCHI_SIZES_PX = { tarjeta: 140, paseo: 160, aurora: 150, pecera: 170, minimal: 96, noche: 180, fondo: 72 };

export const PERCENT = 100;
export const ONE_DECIMAL = 1;
export const TWO_DECIMALS = 2;

export const AFK_WALLPAPER_TEMPLATE = "fondo";
export const AFK_WALLPAPERS_QUERY_KEY = ["afk", "fondos"];
