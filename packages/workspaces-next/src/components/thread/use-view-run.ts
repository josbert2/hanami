import { useRunsStore } from "@/live/runs-store";
import { useThreadStore } from "./thread-store";

const NO_RUN_IDS: string[] = [];

// The run the thread shows: the open session's, or without a session the one still waiting for its id, unless you
// started a new session over it ("Nueva sesión" while it runs, like the legacy viewKey = null).
export const useViewRun = (workspaceId: string | null, sessionId: string | null) => {
  const runsBehindNewSession = useThreadStore((state) => (workspaceId ? (state.runsBehindNewSession[workspaceId] ?? NO_RUN_IDS) : NO_RUN_IDS));
  return useRunsStore((state) =>
    Object.values(state.runs).find(
      (candidate) => candidate.workspaceId === workspaceId && (candidate.sessionId ? candidate.sessionId === sessionId : !sessionId && !runsBehindNewSession.includes(candidate.runId)),
    ),
  );
};
