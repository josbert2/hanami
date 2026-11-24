import { notify } from "@/components/notify/notify";
import { postMessage } from "@/components/composer/composer-queries";
import { useRunsStore } from "@/live/runs-store";
import { queryClient } from "@/query-client";

export const CONTINUE_PROMPT = "Sigue donde quedaste.";

// Picks the chat up again after the usage limit: the workspace's model, effort and access (the server fills them in).
export const continueSession = async (workspaceId: string, sessionId: string) => {
  try {
    const run = await postMessage(workspaceId, { text: CONTINUE_PROMPT, images: [], sessionId, model: "", effort: "", access: "" });
    useRunsStore.getState().receiveRun({ ...run, sessionId: run.sessionId ?? sessionId });
    void queryClient.invalidateQueries({ queryKey: ["workspaces", workspaceId, "sessions"] });
    return true;
  } catch (error) {
    notify({ kind: "error", title: "No se pudo continuar", body: error instanceof Error ? error.message : String(error), workspaceId });
    return false;
  }
};
