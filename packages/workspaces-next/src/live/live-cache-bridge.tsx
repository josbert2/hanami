import { useQueryClient } from "@tanstack/react-query";
import { sessionsQuery, syncStatusQuery, workspacesQuery } from "@/api/queries";
import { useSessionTabsStore } from "@/components/thread/session-tabs-store";
import { FINISHED_VISIBLE_MS } from "@/constants";
import { useBackgroundStore } from "./background-store";
import { isBackgroundTask, isLensConnection, isPermission, isRun, isSyncStatus, listOf } from "./event-guards";
import { useLensConnectionsStore } from "./lens-connections-store";
import { useRunsStore } from "./runs-store";
import { useLiveEvent } from "./use-live-event";
import { useReportOpenTabs } from "./use-report-open-tabs";
import { useSyncArrivedNotice } from "./use-sync-arrived-notice";

// Live events that update data the app already holds, so nothing has to refetch.
export const LiveCacheBridge = () => {
  const queryClient = useQueryClient();
  const runsStore = useRunsStore.getState();
  useSyncArrivedNotice();
  useReportOpenTabs();

  useLiveEvent("sync", (event) => {
    if (isSyncStatus(event.status)) queryClient.setQueryData(syncStatusQuery.queryKey, event.status);
  });
  useLiveEvent("hello", (event) => {
    runsStore.receiveHello(listOf(event.runs, isRun), Array.isArray(event.permissions) ? listOf(event.permissions, isPermission) : null);
    if (Array.isArray(event.lens)) useLensConnectionsStore.getState().setConnections(listOf(event.lens, isLensConnection));
    if (Array.isArray(event.background)) {
      useBackgroundStore.getState().receiveAll(
        event.background.flatMap((entry: unknown) =>
          typeof entry === "object" && entry !== null && "sessionId" in entry && typeof entry.sessionId === "string" && "workspaceId" in entry && typeof entry.workspaceId === "string"
            ? [{ sessionId: entry.sessionId, workspaceId: entry.workspaceId, tasks: listOf("tasks" in entry ? entry.tasks : [], isBackgroundTask), since: "since" in entry ? Number(entry.since) || Date.now() : Date.now() }]
            : [],
        ),
      );
    }
  });
  useLiveEvent("background", (event) => {
    if (typeof event.sessionId !== "string" || typeof event.workspaceId !== "string") return;
    useBackgroundStore.getState().receive(event.sessionId, { workspaceId: event.workspaceId, tasks: listOf(event.tasks, isBackgroundTask), since: Number(event.since) || Date.now() });
  });
  useLiveEvent("workspaces", () => void queryClient.invalidateQueries({ queryKey: workspacesQuery.queryKey, exact: true }));
  useLiveEvent("session-title", (event) => {
    if (typeof event.workspaceId !== "string" || typeof event.sessionId !== "string" || typeof event.title !== "string") return;
    useSessionTabsStore.getState().renameTab(event.sessionId, event.title);
    void queryClient.invalidateQueries({ queryKey: sessionsQuery(event.workspaceId).queryKey, exact: true });
  });
  // Una actualización que empezó en otra pestaña (o la simulada): el aviso se entera al momento.
  useLiveEvent("app-update", () => void queryClient.invalidateQueries({ queryKey: ["app-update"], exact: true }));
  useLiveEvent("lens", (event) => useLensConnectionsStore.getState().setConnections(listOf(event.connections, isLensConnection)));
  useLiveEvent("run", (event) => {
    const run = event.run;
    if (!isRun(run)) return;
    useRunsStore.getState().receiveRun(run);
    queryClient.setQueryData(workspacesQuery.queryKey, (workspaces) => workspaces?.map((workspace) => (workspace.id === run.workspaceId ? { ...workspace, lastActivity: Date.now() } : workspace)));
    if (run.state !== "working" && run.state !== "approval") window.setTimeout(() => useRunsStore.getState().forgetFinished(run.runId), FINISHED_VISIBLE_MS);
  });
  useLiveEvent("permission", (event) => {
    if (isPermission(event.permission)) useRunsStore.getState().receivePermission(event.permission);
  });
  useLiveEvent("permission-resolved", (event) => {
    if (typeof event.permissionId === "string") useRunsStore.getState().resolvePermission(event.permissionId);
  });
  return null;
};
