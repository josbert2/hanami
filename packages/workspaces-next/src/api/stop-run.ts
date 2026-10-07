import { useRunsStore } from "@/live/runs-store";
import { log } from "@/utils/log";
import { ApiError, apiRequest } from "./client";

// A 404 means the server already finished the run and the finish event never reached this tab: the run leaves the UI
// instead of staying "working" forever with a stop button that can't work.
export const stopRun = async (runId: string) => {
  try {
    await apiRequest<unknown>(`/runs/${runId}/stop`, { method: "POST" });
    log("info", "runs", "detenido", { runId });
  } catch (error) {
    const run = useRunsStore.getState().runs[runId];
    if (error instanceof ApiError && error.status === 404 && run) {
      log("warn", "runs", "el servidor ya no tiene este run; se marca como detenido", { runId, title: run.title });
      useRunsStore.getState().receiveRun({ ...run, state: "stopped" });
      return;
    }
    log("warn", "runs", "no se pudo detener", { runId, error: error instanceof Error ? error.message : String(error) });
  }
};
