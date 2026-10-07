import type { SummaryPeriod } from "./summary-types";

export const SUMMARY_PERIODS: { id: SummaryPeriod; label: string }[] = [
  { id: "today", label: "Hoy" },
  { id: "last-seen", label: "Desde la última vez" },
];

export const SUMMARY_RUNS_PER_WORKSPACE = 4;
export const SUMMARY_PEDIDOS_SHOWN = 5;
export const SUMMARY_COMMITS_PER_REPO = 4;
export const SUMMARY_DIRTY_FILES_SHOWN = 6;
export const SUMMARY_KPI_NAMES_SHOWN = 3;
export const SUMMARY_SKELETON_ROWS = 3;

export const SUMMARY_RELOAD_DEBOUNCE_MS = 1500;
export const SUMMARY_ICON_SIZE_PX = 16;
export const SUMMARY_SMALL_ICON_SIZE_PX = 14;
export const SUMMARY_ERROR_ICON_SIZE_PX = 20;
export const SUMMARY_MOCHI_SIZE_PX = 44;
export const SUMMARY_MOCHI_RESOLUTION_PX = 88;

export const MORNING_END_HOUR = 12;
export const EVENING_START_HOUR = 20;

export const RUN_STATE_LABELS: Record<string, string> = {
  error: "Con error",
  stopped: "Detenida",
  working: "En curso",
  approval: "Esperando permiso",
  question: "Te pregunta",
};
export const SUMMARY_PET_MOCHI_PX = 180;
