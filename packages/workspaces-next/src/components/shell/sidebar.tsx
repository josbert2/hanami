import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { workspacesQuery } from "@/api/queries";
import type { Workspace } from "@/api/types";
import { ConfirmDialog } from "@/components/dialogs/confirm-dialog";
import { useDialogsStore } from "@/components/dialogs/dialogs-store";
import { WorkspaceDialog } from "@/components/dialogs/workspace-dialog";
import { WorkspaceSettingsDialog } from "@/components/dialogs/workspace-settings-dialog";
import { notify } from "@/components/notify/notify";
import { useAgentationStore } from "@/components/settings/integrations/agentation-store";
import { errorMessage } from "@/components/side-panel/utils/error-message";
import { escapeHtml } from "@/components/thread/utils/escape-html";
import { sendJson } from "@/components/sidebar/sidebar-api";
import { WorkspaceList } from "@/components/sidebar/workspace-list";
import { Tooltip } from "@/components/tooltip/tooltip";
import { savePref } from "@/utils/save-pref";
import { SidebarNavFoot, SidebarNavHead, useIsSidebarNav } from "./sidebar-nav";

// The split button: the big part creates a workspace; the arrow opens the other ways to start.
const NewWorkspaceSplit = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const openNewWorkspace = useDialogsStore((store) => store.openNewWorkspace);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const splitRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isMenuOpen) return;
    const closeOnOutside = (event: MouseEvent) => {
      if (!(event.target instanceof Node && splitRef.current?.contains(event.target))) setIsMenuOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => event.key === "Escape" && setIsMenuOpen(false);
    document.addEventListener("click", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("click", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isMenuOpen]);

  // Consulta: opens (creating it the first time) the "Consultas" workspace on a fresh session, ready to type.
  const openConsulta = async () => {
    setIsMenuOpen(false);
    const workspace = await sendJson<Workspace>("/consultas", "POST").catch((error: unknown) => {
      notify({ kind: "error", title: "No pude abrir la consulta", body: escapeHtml(errorMessage(error)) });
      return null;
    });
    if (!workspace) return;
    queryClient.setQueryData(workspacesQuery.queryKey, (current) => (current?.some((candidate) => candidate.id === workspace.id) ? current : [...(current ?? []), workspace]));
    savePref("lens-ws-current", workspace.id);
    void navigate({ to: "/w/$workspaceId", params: { workspaceId: workspace.id } });
  };

  return (
    <div className="ws-split" id="ws-split" ref={splitRef}>
      <button type="button" className="ws-split-main new-workspace" id="new-workspace" onClick={openNewWorkspace}>
        <svg viewBox="0 0 24 24" width="16" height="16">
          <path d="M12 5v14M5 12h14" />
        </svg>
        <span>Nuevo workspace</span>
      </button>
      <button type="button" className="ws-split-more" id="ws-split-more" aria-haspopup="menu" aria-expanded={isMenuOpen} aria-label="Más formas de empezar" onClick={() => setIsMenuOpen((isOpen) => !isOpen)}>
        <svg viewBox="0 0 24 24" width="16" height="16">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      <div className="ws-split-menu" id="ws-split-menu" role="menu" hidden={!isMenuOpen}>
        <button type="button" role="menuitem" id="quick-session" onClick={() => void openConsulta()}>
          <svg viewBox="0 0 24 24" width="16" height="16">
            <path d="M7.5 18.5 4 21V7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v8.5a3 3 0 0 1-3 3Z" />
            <path d="M8.5 9.5h7M8.5 13h4.5" />
          </svg>
          <span>
            <b>Consulta</b>
            <small>Una sesión suelta, sin proyecto</small>
          </span>
        </button>
        <button
          type="button"
          role="menuitem"
          data-split-workspace=""
          onClick={() => {
            setIsMenuOpen(false);
            openNewWorkspace();
          }}
        >
          <svg viewBox="0 0 24 24" width="16" height="16">
            <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
          </svg>
          <span>
            <b>Workspace</b>
            <small>Desde la carpeta de un proyecto</small>
          </span>
        </button>
      </div>
    </div>
  );
};

const AgentationStatus = () => {
  const isConnected = useAgentationStore((state) => state.isConnected);
  return (
    <div className="agentation-status" id="agentation-status" data-connected={isConnected}>
      <i />
      <span>{isConnected ? "Agentation conectado" : "Agentation sin conexión"}</span>
    </div>
  );
};

export const Sidebar = () => {
  const isSidebarNav = useIsSidebarNav();
  return (
    <aside className={isSidebarNav ? "sidebar has-nav" : "sidebar"}>
      {isSidebarNav ? <SidebarNavHead /> : null}
      <NewWorkspaceSplit />
      <WorkspaceList />
      <div className="sidebar-footer">
        <AgentationStatus />
      </div>
      {isSidebarNav ? <SidebarNavFoot /> : null}
      <WorkspaceDialog />
      <WorkspaceSettingsDialog />
      <ConfirmDialog />
      <Tooltip />
    </aside>
  );
};
