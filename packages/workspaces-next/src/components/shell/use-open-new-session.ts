import { useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";
import { requestAppCommand } from "@/stores/app-commands-store";
import { readStoredText } from "@/utils/read-stored-text";

const CURRENT_WORKSPACE_KEY = "lens-ws-current";

// A new session of the open workspace. From another view it goes straight to that workspace's new-session page:
// "/" would reopen its latest session after the command already ran.
export const useOpenNewSession = () => {
  const navigate = useNavigate();
  return useCallback(() => {
    const workspaceId = readStoredText(CURRENT_WORKSPACE_KEY);
    if (document.body.dataset.view !== "workspaces" && workspaceId) {
      void navigate({ to: "/w/$workspaceId", params: { workspaceId } }).then(() => document.getElementById("prompt")?.focus());
      return;
    }
    requestAppCommand("newSession");
  }, [navigate]);
};
