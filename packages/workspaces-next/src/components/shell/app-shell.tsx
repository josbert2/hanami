import { lazy, Suspense } from "react";
import { CommandPalette } from "@/components/palette/command-palette";
import { useTemaStore } from "@/components/views/tema/tema-store";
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
import { useDialogsStore } from "@/components/dialogs/dialogs-store";
import { OnceOpened } from "@/components/dialogs/once-opened";
import { useProfileShortcuts } from "./use-profile-shortcuts";
import { useSidebarToggleShortcut } from "./use-sidebar-toggle";
import { SecureSendDialog } from "@/components/send/secure-send-dialog";
import { useChatBackdropRotation } from "@/components/settings/appearance/use-chat-backdrop-rotation";
import { useAppearanceStore } from "@/components/settings/appearance/appearance-store";

// The theme editor floats over the app (Ajustes → Temas → «Crear tema»); loaded only when opened.
// Off by default (Ajustes → Apariencia): its lofi player and animated icons load only when it is on.
const UsageBar = lazy(() => import("@/components/usage-bar/usage-bar").then((module) => ({ default: module.UsageBar })));
const ProfileDialog = lazy(() => import("@/components/dialogs/profile-dialog").then((module) => ({ default: module.ProfileDialog })));
const TemaPanel = lazy(() => import("@/components/views/tema/tema-view").then((module) => ({ default: module.TemaPanel })));

export const AppShell = () => {
  const currentView = useCurrentView();
  const isProfileEditorOpen = useDialogsStore((store) => store.isProfileEditorOpen);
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
  const isTemaOpen = useTemaStore((state) => state.isOpen);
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
        <OnceOpened open={isProfileEditorOpen}>
          <ProfileDialog />
        </OnceOpened>
        <NalaCorner />
      </div>
      {isUsageBarOn ? (
        <Suspense fallback={null}>
          <UsageBar />
        </Suspense>
      ) : null}
      <SecureSendDialog />
      {isTemaOpen ? (
        <Suspense fallback={null}>
          <TemaPanel />
        </Suspense>
      ) : null}
    </>
  );
};
