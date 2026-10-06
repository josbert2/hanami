import { useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";
import type { Run } from "@/api/types";
import { useThreadStore } from "@/components/thread/thread-store";
import { useRunsStore } from "@/live/runs-store";

// A run started from the pane (GitHub "Arreglar con Claude", a mockup) is shown in the thread right away, like a sent
// message: it has no session yet, so the workspace's route shows it until its id arrives.
export const useShowRun = () => {
  const navigate = useNavigate();
  return useCallback(
    (run: Run) => {
      useRunsStore.getState().receiveRun(run);
      useThreadStore.getState().setAnchorRunId(run.runId);
      void navigate({ to: "/w/$workspaceId", params: { workspaceId: run.workspaceId } });
    },
    [navigate],
  );
};
