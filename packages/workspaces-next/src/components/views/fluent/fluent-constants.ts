export const FLUENT_START_TIME = 20.75;
export const FLUENT_TIME_RATE = 1.2;
export const FLUENT_MAX_FRAME_SECONDS = 0.05;
export const FLUENT_ANIMATED_PREVIEW_PX = 420;
export const FLUENT_STATIC_PREVIEW_PX = 1100;
export const FLUENT_EXPORT_WIDTH_PX = 2048;
export const FLUENT_EXPORT_HEIGHT_PX = 1506;
export const FLUENT_MAX_STOPS = 8;
export const FLUENT_MIN_STOPS = 2;
export const FLUENT_SAVED_STORAGE_KEY = "lens-ws-next-fluent-saved";
export const FLUENT_RECIPE_PATTERN = /var ee=\{"version":1.*?\};/;
export const FLUENT_MIN_BAND_GAP = 0.03;
export const FLUENT_PALETTE_SAMPLE_PX = 120;
export const FLUENT_DEFAULT_PALETTE_SIZE = 5;
export const FLUENT_TEXT_FONTS = [
  { id: "Inter", label: "Inter" },
  { id: "Instrument Serif", label: "Instrument Serif" },
  { id: "Geist", label: "Geist" },
  { id: "Manrope", label: "Manrope" },
  { id: "Source Serif 4", label: "Source Serif" },
  { id: "Caveat", label: "Caveat" },
  { id: "JetBrains Mono", label: "JetBrains Mono" },
];
export const FLUENT_SOFTEN_MAX_PX = 80;
export const FLUENT_CONTRAST_COLUMNS = 12;
export const FLUENT_CONTRAST_ROWS = 8;
export const FLUENT_CONTRAST_REFRESH_MS = 700;
export const FLUENT_SHARE_HASH_KEY = "g";
// Shapes the canvas can be locked to, so the preview is exactly what gets exported. "free" follows the stage.
export const FLUENT_FORMATS = [
  { id: "free", label: "Libre", width: FLUENT_EXPORT_WIDTH_PX, height: FLUENT_EXPORT_HEIGHT_PX },
  { id: "16:9", label: "16:9 · Escritorio", width: 2560, height: 1440 },
  { id: "4:3", label: "4:3 · Presentación", width: 2048, height: 1536 },
  { id: "1:1", label: "1:1 · Cuadrado", width: 2048, height: 2048 },
  { id: "4:5", label: "4:5 · Instagram", width: 1600, height: 2000 },
  { id: "9:16", label: "9:16 · Historia", width: 1440, height: 2560 },
] as const;
export type FluentFormatId = (typeof FLUENT_FORMATS)[number]["id"];
// Types whose colours sit at points on the canvas (the recipe's `mesh`) that you can drag.
export const FLUENT_SPOT_TYPES = new Set(["FLOW", "AIR"]);
export const FLUENT_AIR_DEFAULT_SPOTS: [number, number][] = [[16, 82], [78, 26], [88, 84], [24, 16], [50, 55], [62, 100]];
export const FLUENT_VIDEO_SECONDS = 6;
export const FLUENT_VIDEO_WIDTH_PX = 960;
export const FLUENT_VIDEO_FPS = 30;
export const FLUENT_VIDEO_BITS_PER_SECOND = 8_000_000;
