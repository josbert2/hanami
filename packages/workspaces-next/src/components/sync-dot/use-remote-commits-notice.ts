import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { notify } from "@/components/notify/notify";
import { escapeHtml } from "@/components/thread/utils/escape-html";
import { requestAppCommand } from "@/stores/app-commands-store";
import type { RemoteStatus } from "./sync-dot-types";

const isRemoteKey = (queryKey: readonly unknown[]): queryKey is ["workspaces", string, "remote"] => queryKey.length === 3 && queryKey[0] === "workspaces" && typeof queryKey[1] === "string" && queryKey[2] === "remote";
const isRemoteStatus = (value: unknown): value is RemoteStatus => typeof value === "object" && value !== null && "behind" in value && "incoming" in value;
const plural = (count: number) => (count === 1 ? "" : "s");

// New commits on the remote: every read of a repo's remote (the branch chip and the sync dot poll them every few
// minutes) compares with the last one, and more commits to bring down shows a notice whose "Ver" opens the list.
export const useRemoteCommitsNotice = () => {
  const queryClient = useQueryClient();
  useEffect(() => {
    const behindByWorkspace = new Map<string, number>();
    return queryClient.getQueryCache().subscribe((event) => {
      if (event.type !== "updated" || event.action.type !== "success" || !isRemoteKey(event.query.queryKey)) return;
      const remote: unknown = event.query.state.data;
      if (!isRemoteStatus(remote)) return;
      const workspaceId = event.query.queryKey[1];
      const previous = behindByWorkspace.get(workspaceId);
      behindByWorkspace.set(workspaceId, remote.behind);
      if (previous === undefined || !remote.behind || remote.behind <= previous) return;
      notify({
        kind: "info",
        title: `Hay ${remote.behind} cambio${plural(remote.behind)} nuevo${plural(remote.behind)} en ${remote.upstream}`,
        body: escapeHtml(remote.incoming[0]?.subject ?? ""),
        actions: [{ label: "Ver", tone: "primary", run: () => requestAppCommand("remoteMenu") }],
      });
    });
  }, [queryClient]);
};
