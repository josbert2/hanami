import { RUN_STATE_TO_MOCHI } from "../island-labels";

// The legacy's own per-state Mochis ("lensN-*", Ajustes → Estados) aren't ported yet: the engine's base animation
// for each state stands in, a question keeping its own head tilt.
export const islandMochiState = (state: string, attention: string | null) => (state === "approval" && attention === "question" ? "question" : (RUN_STATE_TO_MOCHI[state] ?? "idle"));
