import { useNavigate } from "@tanstack/react-router";
import { useCallback, useRef } from "react";
import { collapseIsland } from "@/components/island/island-expansion";
import { useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import type { RunLike } from "./notify-types";

export const useOpenRunSession = () => {
  const navigate = useNavigate();
  const workspaceId = useCurrentWorkspaceId();
  const workspaceIdRef = useRef(workspaceId);
  workspaceIdRef.current = workspaceId;
  return useCallback(
    async (run: RunLike) => {
      collapseIsland();
      if (run.sessionId) return navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId: run.workspaceId, sessionId: run.sessionId } });
      if (run.workspaceId !== workspaceIdRef.current) return navigate({ to: "/w/$workspaceId", params: { workspaceId: run.workspaceId } });
    },
    [navigate],
  );
};
