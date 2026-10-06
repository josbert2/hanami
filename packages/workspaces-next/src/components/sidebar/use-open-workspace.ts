import { useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";
import { savePref } from "@/utils/save-pref";
import { sessionToOpen } from "@/utils/session-to-open";

export const useOpenWorkspace = () => {
  const navigate = useNavigate();
  return useCallback(
    async (workspaceId: string) => {
      savePref("lens-ws-current", workspaceId);
      const sessionId = await sessionToOpen(workspaceId);
      if (sessionId) void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId, sessionId } });
      else void navigate({ to: "/w/$workspaceId", params: { workspaceId } });
    },
    [navigate],
  );
};
