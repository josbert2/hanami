import type { Run } from "@/api/types";

export const keyForRun = (run: Run) => run.sessionId ?? `run:${run.runId}`;
