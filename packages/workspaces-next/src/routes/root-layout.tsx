import { Suspense, lazy, useEffect } from "react";
import { startStateTheme } from "@/components/settings/states/state-mochis";
import { useQuery } from "@tanstack/react-query";
import { startCalmAnimations } from "@/utils/calm-animations";
import { syncStatusQuery } from "@/api/queries";
import { AppShell } from "@/components/shell/app-shell";
import { WindowControls } from "@/components/shell/window-controls";
import { TabFavicon } from "@/components/island/tab-favicon";
import { NotificationHost } from "@/components/notify/notification-host";
import { ProfileTransition } from "@/components/profile-transition/profile-transition";
import { ThreadLiveBridge } from "@/components/thread/thread-live-bridge";
import { ContinueClock } from "@/components/thread/usage-limit/continue-clock";
import { MentorTrainingHost } from "@/components/views/agents/mentor/mentor-training-host";
import { TransferNotifier } from "@/components/views/transfer/use-transfer-notifications";
import { LiveCacheBridge } from "@/live/live-cache-bridge";
import { useProfileScopeSync } from "@/live/use-profile-scope-sync";

// Only shows when sync isn't set up yet: it loads then.
const LoginGate = lazy(() => import("@/components/login/login-gate").then((module) => ({ default: module.LoginGate })));

// Workspaces opens only with a session of your Lens Sync account on this PC; without one, the login screen.
export const RootLayout = () => {
  useEffect(() => startStateTheme(), []);
  useEffect(() => startCalmAnimations(), []);
  useProfileScopeSync();
  const syncStatus = useQuery(syncStatusQuery);
  if (syncStatus.isPending) return null;
  return (
    <>
      <LiveCacheBridge />
      <ThreadLiveBridge />
      <ContinueClock />
      <NotificationHost />
      <ProfileTransition />
      <TabFavicon />
      <TransferNotifier />
      <MentorTrainingHost />
      <WindowControls />
      {syncStatus.data?.configured === false ? (
        <Suspense fallback={null}>
          <LoginGate status={syncStatus.data} />
        </Suspense>
      ) : <AppShell />}
    </>
  );
};
