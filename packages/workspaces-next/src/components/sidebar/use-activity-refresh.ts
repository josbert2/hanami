import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { apiRequest } from "@/api/client";
import { sessionsQuery, workspacesQuery } from "@/api/queries";
import type { Workspace } from "@/api/types";
import { useCurrentWorkspaceId } from "@/hooks/use-current-workspace";

const ACTIVITY_REFRESH_MS = 20_000;

// The workspace list is read once, so "Hace 1 h" (and the move to "En pausa") would go stale while sessions keep
// working here or in a terminal: every 20 s the last activity, recent sessions and git come again from the server,
// and the open workspace's sessions take their newer times (so a session's unread dot shows without reloading).
export const useActivityRefresh = () => {
  const queryClient = useQueryClient();
  const workspaceId = useCurrentWorkspaceId();
  useEffect(() => {
    const refresh = async () => {
      if (document.hidden) return;
      const fresh = await apiRequest<Workspace[]>("/workspaces").catch(() => null);
      if (!fresh) return;
      queryClient.setQueryData(workspacesQuery.queryKey, (workspaces) =>
        workspaces?.map((workspace) => {
          const match = fresh.find((candidate) => candidate.id === workspace.id);
          if (!match) return workspace;
          return {
            ...workspace,
            lastActivity: Math.max(match.lastActivity ?? 0, workspace.lastActivity ?? 0) || workspace.lastActivity,
            recentSessions: match.recentSessions ?? workspace.recentSessions,
            ...("git" in match ? { git: match.git } : {}),
          };
        }),
      );
      const recent = fresh.find((candidate) => candidate.id === workspaceId)?.recentSessions ?? [];
      if (!workspaceId || !recent.length) return;
      queryClient.setQueryData(sessionsQuery(workspaceId).queryKey, (sessions) =>
        sessions?.map((session) => {
          const match = recent.find((candidate) => candidate.id === session.sessionId);
          return match && match.mtime > (session.lastModified ?? 0) ? { ...session, lastModified: match.mtime } : session;
        }),
      );
    };
    const timer = window.setInterval(refresh, ACTIVITY_REFRESH_MS);
    const onVisibility = () => document.visibilityState === "visible" && void refresh();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [queryClient, workspaceId]);
};
