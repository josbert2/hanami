import { CommandPalette } from "@/components/palette/command-palette";
import { NalaCorner } from "@/components/nala/nala-corner";
import { EdgeNotes } from "@/components/edgenotes/edgenotes";
import { AfkLayer } from "@/components/settings/general/afk/afk-layer";
import { GlassBackdrop } from "./glass-backdrop";
import { useBodyView } from "@/hooks/use-body-view";
import { useCurrentView } from "@/hooks/use-current-view";
import { useTabHiddenClass } from "@/hooks/use-tab-hidden-class";
import { useLiteShortcut } from "@/components/settings/appearance/use-lite-shortcut";
import { Conversation } from "./conversation";
import { Rail } from "./rail";
import { Sidebar } from "./sidebar";
import { ToolRail } from "./tool-rail";
import { useIsSidebarNav } from "./sidebar-nav";
import { useAwaySummary } from "./use-away-summary";
import { useNewSessionShortcut } from "./use-new-session-shortcut";
import { useActivityRefresh } from "@/components/sidebar/use-activity-refresh";
import { useRemoteCommitsNotice } from "@/components/sync-dot/use-remote-commits-notice";
import { CurrentView } from "./current-view";
import { ProfileDialog } from "@/components/dialogs/profile-dialog";
import { useProfileShortcuts } from "./use-profile-shortcuts";
import { useSidebarToggleShortcut } from "./use-sidebar-toggle";
import { UsageBar } from "@/components/usage-bar/usage-bar";
import { SpacesWelcome } from "@/components/spaces/spaces-welcome";
import { SecureSendDialog } from "@/components/send/secure-send-dialog";
import { useChatBackdropRotation } from "@/components/settings/appearance/use-chat-backdrop-rotation";
import { useAppearanceStore } from "@/components/settings/appearance/appearance-store";

export const AppShell = () => {
  const currentView = useCurrentView();
  useBodyView(currentView);
  useNewSessionShortcut();
  useRemoteCommitsNotice();
  useAwaySummary();
  useTabHiddenClass();
  useLiteShortcut();
  useActivityRefresh();
  useProfileShortcuts();
  useSidebarToggleShortcut();
  useChatBackdropRotation();
  const isSidebarNav = useIsSidebarNav();
  const isUsageBarOn = useAppearanceStore((state) => state.values.usageBar === "on");
  return (
    <>
      <div className="app">
        {isSidebarNav ? null : <Rail currentView={currentView} />}
        <Sidebar />
        <Conversation />
        <CurrentView view={currentView} />
        {/* Después de la vista: fuera de Workspaces el riel sigue a la derecha, solo con el grupo Vistas. */}
        <ToolRail />
        <EdgeNotes />
        <GlassBackdrop />
        <AfkLayer />
        <CommandPalette />
        <ProfileDialog />
        <NalaCorner />
      </div>
      {isUsageBarOn ? <UsageBar /> : null}
      <SpacesWelcome />
      <SecureSendDialog />
    </>
  );
};
