export const EFFORT_LABELS: Record<string, string> = { low: "Bajo", medium: "Medio", high: "Alto", xhigh: "Muy alto", max: "Máximo" };

export const WORKSPACE_SWATCHES = ["#22d3ee", "#f5a524", "#a5b4fc", "#f472b6", "#34d399", "#ff8d97", "#c6f432", "#ededed"];

export const PRINCIPAL_PROFILE_ID = "principal";

export const AUTO_ARCHIVE_OPTIONS = [
  { value: "0", label: "Nunca" },
  { value: "7", label: "Tras 7 días" },
  { value: "14", label: "Tras 14 días" },
  { value: "30", label: "Tras 30 días" },
];

export const DISMISSED_UPDATE_STORAGE_KEY = "ws-update-dismissed";

export const COMPACT_AT_OPTIONS = [
  { value: 150000, label: "A los 150k tokens" },
  { value: 300000, label: "A los 300k tokens" },
  { value: 500000, label: "A los 500k tokens" },
  { value: 0, label: "Al límite del modelo" },
];

export const COMPACT_AT_DEFAULT = 300000;

export const ARCHIVE_IDLE_OPTIONS = [
  { value: 2, label: "Tras 2 horas" },
  { value: 5, label: "Tras 5 horas" },
  { value: 12, label: "Tras 12 horas" },
  { value: 24, label: "Tras 1 día" },
  { value: 0, label: "Nunca" },
];

export const ARCHIVE_IDLE_DEFAULT = 5;

export const RUN_BUDGET_OPTIONS = [
  { value: 0, label: "Sin tope" },
  { value: 1, label: "US$1" },
  { value: 2, label: "US$2" },
  { value: 5, label: "US$5" },
  { value: 10, label: "US$10" },
];
