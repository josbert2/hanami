import { CommandPalette } from "@/components/palette/command-palette";
import { EdgeNotes } from "@/components/edgenotes/edgenotes";
import { AfkLayer } from "@/components/settings/general/afk/afk-layer";
import { GlassBackdrop } from "./glass-backdrop";
import { useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { useBodyView } from "@/hooks/use-body-view";
import { useCurrentView } from "@/hooks/use-current-view";
import { useTabHiddenClass } from "@/hooks/use-tab-hidden-class";
import { Conversation } from "./conversation";
import { Rail } from "./rail";
import { SessionsColumn } from "./sessions-column";
import { Sidebar } from "./sidebar";
import { useIsSidebarNav } from "./sidebar-nav";
import { useAwaySummary } from "./use-away-summary";
import { useNewSessionShortcut } from "./use-new-session-shortcut";
import { useActivityRefresh } from "@/components/sidebar/use-activity-refresh";
import { useRemoteCommitsNotice } from "@/components/sync-dot/use-remote-commits-notice";
import { CurrentView } from "./current-view";
import { ProfileDialog } from "@/components/dialogs/profile-dialog";
import { useProfileShortcuts } from "./use-profile-shortcuts";
import { useSidebarToggleShortcut } from "./use-sidebar-toggle";

export const AppShell = () => {
  const currentView = useCurrentView();
  useBodyView(currentView);
  useNewSessionShortcut();
  useRemoteCommitsNotice();
  useAwaySummary();
  useTabHiddenClass();
  useActivityRefresh();
  useProfileShortcuts();
  useSidebarToggleShortcut();
  const isSidebarNav = useIsSidebarNav();
  const isPanels = useAppearanceStore((state) => state.values.navStyle === "panels");
  return (
    <div className="app">
      {isSidebarNav ? null : <Rail currentView={currentView} />}
      <Sidebar />
      {isPanels && currentView === "workspaces" ? <SessionsColumn /> : null}
      <Conversation />
      <CurrentView view={currentView} />
      <EdgeNotes />
      <GlassBackdrop />
      <AfkLayer />
      <CommandPalette />
      <ProfileDialog />
    </div>
  );
};
