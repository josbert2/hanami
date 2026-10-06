import type { PanelStatus } from "./panel-types";

export const PANEL_STATES: Record<PanelStatus, { label: string; color: string; mochi: string }> = {
  approval: { label: "Permiso", color: "#f5a524", mochi: "approval" },
  question: { label: "Pregunta", color: "#22d3ee", mochi: "question" },
  working: { label: "Trabajando", color: "#3b9eff", mochi: "working" },
  finished: { label: "Listo", color: "#34d399", mochi: "finished" },
  error: { label: "Error", color: "#f4505e", mochi: "error" },
  idle: { label: "Detenido", color: "#8a8f98", mochi: "idle" },
};

export const LIVE_STATUS_ORDER: Record<string, number> = { approval: 0, question: 1, working: 2 };
export const PANEL_PERIODS = [
  { days: 1, label: "Hoy" },
  { days: 7, label: "7 días" },
  { days: 30, label: "30 días" },
];
export const DAY_MS = 24 * 60 * 60 * 1000;
export const SECONDS_PER_MINUTE = 60;
export const MS_PER_SECOND = 1000;
export const PANEL_TICK_MS = 1000;
export const PANEL_RELOAD_AFTER_RUN_MS = 300;
export const OPEN_DIFF_DELAY_MS = 150;
export const PANEL_MOCHI_SIZE_PX = 32;
export const PANEL_MOCHI_RESOLUTION_PX = 64;
export const ASK_TOOL_NAME = "AskUserQuestion";
export const STAT_COLORS = { working: "#3b9eff", waiting: "#f5a524", finished: "#34d399", error: "#f4505e" };
