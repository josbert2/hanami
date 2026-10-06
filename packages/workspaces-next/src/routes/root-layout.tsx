import { Outlet } from "@tanstack/react-router";
import { LiveCacheBridge } from "@/live/live-cache-bridge";

export const RootLayout = () => (
  <>
    <LiveCacheBridge />
    <Outlet />
  </>
);
