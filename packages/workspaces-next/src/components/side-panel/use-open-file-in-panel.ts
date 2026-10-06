import { useQuery } from "@tanstack/react-query";
import { useCallback } from "react";
import { workspacesQuery } from "@/api/queries";
import { notify } from "@/components/notify/notify";
import { useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { useGoToView } from "@/hooks/use-go-to-view";
import { sidePanelActions } from "./side-panel-store";
import { folderOf } from "./utils/folder-of";
import { relativeToWorkspace } from "./utils/relative-to-workspace";

// A file chip in an answer: the file in the pane's Archivos (with its diff and what Claude changed in it). A path
// outside the workspace under /home opens raw in a new tab.
export const useOpenFileInPanel = () => {
  const workspaceId = useCurrentWorkspaceId();
  const workspaces = useQuery(workspacesQuery);
  const goToView = useGoToView();
  const workspace = workspaces.data?.find((candidate) => candidate.id === workspaceId);
  return useCallback(
    (path: string) => {
      const relativePath = workspace ? relativeToWorkspace(path, workspace.path) : null;
      if (!relativePath) {
        if (/^\/home\//.test(path))
          return void window.open(
            `/api/local${path.split("/").map(encodeURIComponent).join("/")}`,
            "_blank",
            "noreferrer",
          );
        return notify({ kind: "info", title: "Ese archivo está fuera del workspace", body: path });
      }
      if (document.body.dataset.view !== "workspaces") void goToView("workspaces");
      const panel = sidePanelActions();
      if (!panel.isOpen) panel.setOpen(true);
      panel.setSurface("files");
      panel.setFilesPath(folderOf(relativePath));
      panel.setOpenFilePath(relativePath);
    },
    [goToView, workspace],
  );
};
