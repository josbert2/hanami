import { CategoryDialog } from "@/components/sidebar/category-dialog";
import { NewWorktreeDialog } from "@/components/sidebar/new-worktree-dialog";
import { ConfirmDialog } from "@/components/dialogs/confirm-dialog";
import { WorkspaceDialog } from "@/components/dialogs/workspace-dialog";
import { lazy } from "react";
import { useDialogsStore } from "@/components/dialogs/dialogs-store";
import { OnceOpened } from "@/components/dialogs/once-opened";
import { useAgentationStore } from "@/components/settings/integrations/agentation-store";
import { WorkspaceList } from "@/components/sidebar/workspace-list";
import { BotsStrip } from "@/components/bots/bots-strip";
import { MermaidDiagrams } from "@/components/mermaid/mermaid-diagrams";
import { CodeSearchDialog } from "@/components/code-search/code-search-dialog";
import { AppUpdateToast } from "@/components/app-update/app-update-toast";
import { ImageZoom } from "@/components/thread/image-zoom";
import { SentTasksWatcher } from "@/components/thread/checklist/sent-task-store";
import { Tooltip } from "@/components/tooltip/tooltip";
import { NewWorkspaceSplit } from "./new-workspace-split";
import { SidebarNavFoot, SidebarNavHead, useIsSidebarNav } from "./sidebar-nav";

const WorkspaceSettingsDialog = lazy(() => import("@/components/dialogs/workspace-settings-dialog").then((module) => ({ default: module.WorkspaceSettingsDialog })));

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
  const isSettingsOpen = useDialogsStore((store) => Boolean(store.settingsWorkspaceId));
  return (
    <aside className={isSidebarNav ? "sidebar has-nav" : "sidebar"}>
      {isSidebarNav ? <SidebarNavHead /> : <NewWorkspaceSplit />}
      {isSidebarNav ? <BotsStrip /> : null}
      <WorkspaceList />
      <div className="sidebar-footer">
        <AgentationStatus />
      </div>
      {isSidebarNav ? <SidebarNavFoot /> : null}
      <WorkspaceDialog />
      <OnceOpened open={isSettingsOpen}>
        <WorkspaceSettingsDialog />
      </OnceOpened>
      <ConfirmDialog />
      <CategoryDialog />
      <NewWorktreeDialog />
      <Tooltip />
      <MermaidDiagrams />
      <CodeSearchDialog />
      <AppUpdateToast />
      <ImageZoom />
      <SentTasksWatcher />
    </aside>
  );
};
