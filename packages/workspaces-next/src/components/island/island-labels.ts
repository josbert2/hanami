export type IslandState = "working" | "approval" | "finished" | "error" | "stopped" | "rest" | "music" | "water";

export const STATE_LABELS: Record<string, string> = { working: "trabajando", approval: "espera tu permiso", finished: "listo", error: "con error", idle: "detenido", rest: "en calma" };
export const RUN_STATE_TO_MOCHI: Record<string, string> = { working: "working", approval: "approval", finished: "finished", error: "error", idle: "idle", rest: "sleeping" };
export const STATE_COLORS: Record<string, string> = { working: "#22d3ee", approval: "#f5a524", finished: "#34d399", error: "#ff8d97", idle: "#6b7079", rest: "#6b7079" };
export const STATE_TOKEN: Record<string, string> = { working: "working", approval: "approval", finished: "done", error: "error", idle: "idle", rest: "idle" };
