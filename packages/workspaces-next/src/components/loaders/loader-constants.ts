export const LOADER_CELL_COUNT = 9;
export const DOT_MATRIX_SCRIPT_SRC = "/vendor/dot-matrix.js";
export const DOT_MATRIX_SIZE_PX = 16;
export const DOT_MATRIX_DOT_SIZE_PX = 2.6;
export const DEFAULT_LOADER_ID = "px-spiral";
export const DEFAULT_LOADER_COLOR_ID = "indigo";
export const APPEARANCE_STORAGE_KEY = "lens-ws-appearance";

export interface LoaderColor {
  id: string;
  swatch: string;
  solid?: string;
}

export const BASE_LOADER_COLORS: LoaderColor[] = [
  { id: "indigo", swatch: "#a5b4fc", solid: "#a5b4fc" },
  { id: "accent", swatch: "var(--accent, #c6f432)", solid: "var(--accent, #c6f432)" },
  { id: "violet", swatch: "#a78bfa", solid: "#a78bfa" },
  { id: "mint", swatch: "#34d399", solid: "#34d399" },
  { id: "state", swatch: "var(--loader-state, var(--state-working))", solid: "var(--loader-state, var(--state-working))" },
];
