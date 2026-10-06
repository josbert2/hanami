import { useQueryClient } from "@tanstack/react-query";
import { syncStatusQuery, workspacesQuery } from "@/api/queries";
import { FINISHED_VISIBLE_MS } from "@/constants";
import { isPermission, isRun, isSyncStatus, listOf } from "./event-guards";
import { useRunsStore } from "./runs-store";
import { useLiveEvent } from "./use-live-event";

// Live events that update data the app already holds, so nothing has to refetch.
export const LiveCacheBridge = () => {
  const queryClient = useQueryClient();
  const runsStore = useRunsStore.getState();

  useLiveEvent("sync", (event) => {
    if (isSyncStatus(event.status)) queryClient.setQueryData(syncStatusQuery.queryKey, event.status);
  });
  useLiveEvent("hello", (event) => runsStore.receiveHello(listOf(event.runs, isRun), Array.isArray(event.permissions) ? listOf(event.permissions, isPermission) : null));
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
