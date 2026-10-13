import { log } from "@/utils/log";
import { apiRequest } from "./client";

export interface SteerImage {
  mediaType: string;
  data: string;
}

// A correction for the run in course: Claude reads it without stopping. False when the run no longer takes it.
export const steerRun = async (runId: string, text: string, images: SteerImage[] = []) => {
  try {
    await apiRequest<unknown>(`/runs/${runId}/steer`, { method: "POST", body: { text, images } });
    log("info", "runs", "corrección enviada", { runId });
    return true;
  } catch (error) {
    log("warn", "runs", "no se pudo corregir el rumbo", { runId, error: error instanceof Error ? error.message : String(error) });
    return false;
  }
};
