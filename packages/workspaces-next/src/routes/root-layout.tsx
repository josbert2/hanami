import { useQuery } from "@tanstack/react-query";
import { syncStatusQuery } from "@/api/queries";
import { LoginGate } from "@/components/login/login-gate";
import { AppShell } from "@/components/shell/app-shell";
import { TabFavicon } from "@/components/island/tab-favicon";
import { NotificationHost } from "@/components/notify/notification-host";
import { LiveCacheBridge } from "@/live/live-cache-bridge";

// Workspaces opens only with a session of your Lens Sync account on this PC; without one, the login screen.
export const RootLayout = () => {
  const syncStatus = useQuery(syncStatusQuery);
  if (syncStatus.isPending) return null;
  return (
    <>
      <LiveCacheBridge />
      <NotificationHost />
      <TabFavicon />
      {syncStatus.data?.configured === false ? <LoginGate status={syncStatus.data} /> : <AppShell />}
    </>
  );
};
