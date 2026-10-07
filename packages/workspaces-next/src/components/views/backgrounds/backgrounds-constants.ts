export const IMPORTED_BACKGROUNDS_STORAGE_KEY = "lens-ws-backgrounds-imported";
export const BUILTIN_BACKGROUND_NAMES: Record<string, string> = { gradiente: "Gradiente vivo", iridiscente: "Iridiscente" };
export const GL_FLOAT = 0x1406;
export const GL_INT = 0x1404;
export const GL_FLOAT_VEC4 = 0x8b52;
export const SLIDER_STEPS = 200;
export const SLIDER_MIN_MAX = 1;
export const SLIDER_RANGE_FACTOR = 3;
export const SEED_THRESHOLD = 50;
export const SEED_MAX = 1000;
export const SPEED_MAX = 3;
export const SPEED_STEP = 0.05;
export const EXPORT_FLASH_MS = 1600;
// Driven by the runtime every frame, or bookkeeping: never shown as controls.
export const HIDDEN_UNIFORM = /^u_(pixelRatio|deltaTime|frame|mouse)|_length$/i;
export const USER_TEMPLATES_STORAGE_KEY = "lens-ws-backgrounds-templates";
export const TEMPLATE_SWATCH_COLORS = 4;
