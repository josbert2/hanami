import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { apiRequest } from "@/api/client";
import { workspacesQuery } from "@/api/queries";
import type { Session } from "@/api/types";
import { notify } from "@/components/notify/notify";
import { appearanceNumber, appearanceText } from "@/components/notify/utils/read-appearance";
import { useSaveWorkspaceField } from "./use-save-workspace-field";

const DAY_MS = 86_400_000;
const MAIN_BRANCHES = new Set(["main", "master", "dev", "develop", "HEAD"]);

interface AutoArchiveInput {
  workspaceId: string | null;
  sessionId: string | null;
  sessions: Session[] | undefined;
  isFetching: boolean;
}

// Sessions archive themselves (Ajustes → General): untouched for N days, or once the PR of their branch is merged or
// closed. Pinned ones, the open one and the ones on the main branches never do. Like the legacy's autoArchiveIdle it
// runs each time the open workspace's sessions are read from the server (on opening it and after a run ends).
export const useAutoArchive = ({ workspaceId, sessionId, sessions, isFetching }: AutoArchiveInput) => {
  const queryClient = useQueryClient();
  const { mutate: saveField } = useSaveWorkspaceField();
  const latestRef = useRef({ workspaceId, sessionId, sessions });
  latestRef.current = { workspaceId, sessionId, sessions };
  const hasSessions = Boolean(sessions);

  useEffect(() => {
    if (!workspaceId || isFetching || !hasSessions) return;
    let isCancelled = false;
    const run = async () => {
      const days = appearanceNumber("autoArchiveDays", 0) || 0;
      const onMerge = appearanceText("archiveOnMerge", "on") !== "off";
      if (!days && !onMerge) return;
      const workspaceOf = () => queryClient.getQueryData(workspacesQuery.queryKey)?.find((candidate) => candidate.id === workspaceId);
      const workspace = workspaceOf();
      if (!workspace) return;
      const archived = new Set(workspace.archivedSessions ?? []);
      const pinned = new Set(workspace.pinnedSessions ?? []);
      const candidates = (latestRef.current.sessions ?? []).filter((session) => !archived.has(session.sessionId) && !pinned.has(session.sessionId) && session.sessionId !== latestRef.current.sessionId);
      const cutoff = Date.now() - days * DAY_MS;
      const idle = days ? candidates.filter((session) => session.lastModified && session.lastModified < cutoff) : [];
      let merged: Session[] = [];
      if (onMerge && workspace.git) {
        const { branches = [] } = await apiRequest<{ branches?: string[] }>(`/workspaces/${workspaceId}/github/done-branches`).catch(() => ({ branches: [] }));
        const done = new Set(branches.filter((branch) => !MAIN_BRANCHES.has(branch)));
        merged = candidates.filter((session) => session.gitBranch && done.has(session.gitBranch));
      }
      const toArchive = [...new Set([...idle, ...merged].map((session) => session.sessionId))].filter((id) => id !== latestRef.current.sessionId);
      if (isCancelled || !toArchive.length || latestRef.current.workspaceId !== workspaceId) return;
      const current = workspaceOf()?.archivedSessions ?? [];
      saveField({ workspaceId, changes: { archivedSessions: [...new Set([...current, ...toArchive])] } });
      if (merged.length) notify({ kind: "info", title: `${merged.length} sesión${merged.length === 1 ? "" : "es"} archivada${merged.length === 1 ? "" : "s"}`, body: "Su PR ya se mergeó o se cerró." });
    };
    void run();
    return () => {
      isCancelled = true;
    };
  }, [workspaceId, isFetching, hasSessions, queryClient, saveField]);
};
