import { sessionsQuery } from "@/api/queries";
import { useRunsStore } from "@/live/runs-store";
import { queryClient } from "@/query-client";

// Opening a workspace shows the session with a live run, else the most recent one; a new session only on request.
export const sessionToOpen = async (workspaceId: string) => {
  const liveRun = Object.values(useRunsStore.getState().runs).find((run) => run.workspaceId === workspaceId && run.sessionId);
  if (liveRun?.sessionId) return liveRun.sessionId;
  const sessions = await queryClient.fetchQuery(sessionsQuery(workspaceId)).catch(() => []);
  return sessions[0]?.sessionId ?? null;
};
