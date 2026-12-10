import { useEffect } from "react";
import { apiRequest } from "@/api/client";
import { useSessionTabsStore } from "@/components/thread/session-tabs-store";

const REPORT_EVERY_MS = 5 * 60_000;

// Tells the server which workspaces are open as tabs, so it never archives them for being idle (server.mjs,
// archiveIdleWorkspaces). Again whenever the tabs change and every few minutes while the app stays open.
export const useReportOpenTabs = () => {
  useEffect(() => {
    let last = "";
    const report = (force: boolean) => {
      const ids = [...new Set(useSessionTabsStore.getState().tabs.map((tab) => tab.workspaceId))].sort();
      const key = ids.join(",");
      if (!ids.length || (!force && key === last)) return;
      last = key;
      void apiRequest("/open-tabs", { method: "POST", body: { workspaceIds: ids } }).catch(() => {});
    };
    report(true);
    const stop = useSessionTabsStore.subscribe(() => report(false));
    const timer = window.setInterval(() => report(true), REPORT_EVERY_MS);
    return () => {
      stop();
      window.clearInterval(timer);
    };
  }, []);
};
