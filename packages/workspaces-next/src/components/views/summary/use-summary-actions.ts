import { useNavigate } from "@tanstack/react-router";
import { useMemo } from "react";
import { useOpenWorkspace } from "@/components/sidebar/use-open-workspace";
import { useGoToView } from "@/hooks/use-go-to-view";
import { savePref } from "@/utils/save-pref";
import type { SummaryActions } from "./summary-types";

const CURRENT_WORKSPACE_KEY = "lens-ws-current";

// The board reads its workspace from lens-ws-current on /board, so it is saved before going there.
export const useSummaryActions = (): SummaryActions => {
  const navigate = useNavigate();
  const goToView = useGoToView();
  const openWorkspace = useOpenWorkspace();
  return useMemo<SummaryActions>(
    () => ({
      openSession: (workspaceId, sessionId) => {
        if (!sessionId) return void openWorkspace(workspaceId);
        savePref(CURRENT_WORKSPACE_KEY, workspaceId);
        void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId, sessionId } });
      },
      openBoard: (workspaceId) => {
        savePref(CURRENT_WORKSPACE_KEY, workspaceId);
        void goToView("board");
      },
      openWorkspace: (workspaceId) => void openWorkspace(workspaceId),
    }),
    [navigate, goToView, openWorkspace],
  );
};
