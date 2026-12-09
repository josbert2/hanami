import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useCallback, useMemo } from "react";
import { sessionsQuery, workspacesQuery } from "@/api/queries";
import { useSidebarActionsStore } from "./sidebar-actions-store";
import { sendJson } from "./sidebar-api";
import { ROW_REMOVE_MS, SNOOZE_MENU_GAP_PX, SNOOZE_MENU_HEIGHT_PX, SNOOZE_MENU_WIDTH_PX } from "./sidebar-constants";
import { useSaveWorkspaceField } from "./use-save-workspace-field";

export interface SessionActions {
  togglePin: (sessionId: string) => void;
  snooze: (sessionId: string, anchor: Element) => void;
  rename: (sessionId: string) => void;
  saveName: (sessionId: string, title: string) => void;
  autoName: (sessionId: string) => void;
  remove: (sessionId: string) => void;
}

// Reads the workspace and its sessions at click time, so the handlers stay stable for the memoized rows.
export const useSessionActions = (workspaceId: string, currentSessionId: string | null): SessionActions => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { mutate: saveField } = useSaveWorkspaceField();
  const workspaceOf = useCallback(() => queryClient.getQueryData(workspacesQuery.queryKey)?.find((workspace) => workspace.id === workspaceId), [queryClient, workspaceId]);
  const sessionsKey = useMemo(() => sessionsQuery(workspaceId).queryKey, [workspaceId]);
  const sessionOf = useCallback((sessionId: string) => queryClient.getQueryData(sessionsKey)?.find((session) => session.sessionId === sessionId), [queryClient, sessionsKey]);

  const togglePin = useCallback(
    (sessionId: string) => {
      const workspace = workspaceOf();
      if (!workspace) return;
      const pinned = new Set(workspace.pinnedSessions ?? []);
      if (pinned.has(sessionId)) pinned.delete(sessionId);
      else {
        pinned.add(sessionId);
        useSidebarActionsStore.getState().popPin(sessionId);
      }
      saveField({ workspaceId, changes: { pinnedSessions: [...pinned] } });
    },
    [workspaceOf, saveField, workspaceId],
  );

  const snooze = useCallback(
    (sessionId: string, anchor: Element) => {
      const workspace = workspaceOf();
      if (!workspace) return;
      const snoozed = workspace.snoozedSessions ?? {};
      if ((snoozed[sessionId] ?? 0) > Date.now()) {
        void saveField({ workspaceId, changes: { snoozedSessions: Object.fromEntries(Object.entries(snoozed).filter(([id]) => id !== sessionId)) } });
        return;
      }
      const rect = anchor.getBoundingClientRect();
      useSidebarActionsStore.getState().openSnoozeMenu({ sessionId, left: Math.min(window.innerWidth - SNOOZE_MENU_WIDTH_PX, rect.left), top: Math.min(window.innerHeight - SNOOZE_MENU_HEIGHT_PX, rect.bottom + SNOOZE_MENU_GAP_PX) });
    },
    [workspaceOf, saveField, workspaceId],
  );

  const rename = useCallback((sessionId: string) => useSidebarActionsStore.getState().startRenaming(sessionId), []);

  // Optimistic: the row shows the new name at once; if saving fails, the list reloads with the old one.
  const saveName = useCallback(
    async (sessionId: string, title: string) => {
      if (!workspaceOf()) return;
      queryClient.setQueryData(sessionsKey, (sessions) => sessions?.map((session) => (session.sessionId === sessionId ? { ...session, title } : session)));
      await sendJson(`/workspaces/${workspaceId}/sessions/${sessionId}`, "PATCH", { title }).catch((error: Error) => window.alert(error.message));
      await queryClient.invalidateQueries({ queryKey: sessionsKey });
    },
    [workspaceOf, workspaceId, queryClient, sessionsKey],
  );

  // Haiku reads the session and names it; the new title arrives with the list refresh (and the live event).
  const autoName = useCallback(
    async (sessionId: string) => {
      if (!workspaceOf()) return;
      const { markNaming } = useSidebarActionsStore.getState();
      markNaming(sessionId, true);
      try {
        await sendJson(`/workspaces/${workspaceId}/sessions/${sessionId}/name`, "POST", {}).catch((error: Error) => window.alert(error.message));
        await queryClient.invalidateQueries({ queryKey: sessionsKey });
      } finally {
        markNaming(sessionId, false);
      }
    },
    [workspaceOf, workspaceId, queryClient, sessionsKey],
  );

  // Optimistic: the row leaves right away and the delete runs behind it; if it fails, it comes back.
  const remove = useCallback(
    (sessionId: string) => {
      const workspace = workspaceOf();
      if (!workspace || !window.confirm(`¿Borrar la sesión "${sessionOf(sessionId)?.title ?? ""}"? Se borra su historial y ya no se puede retomar, tampoco con claude --resume.`)) return;
      const { markRemoving } = useSidebarActionsStore.getState();
      const previous = queryClient.getQueryData(sessionsKey);
      markRemoving(sessionId, true);
      window.setTimeout(() => {
        markRemoving(sessionId, false);
        queryClient.setQueryData(sessionsKey, (sessions) => sessions?.filter((session) => session.sessionId !== sessionId));
        if (currentSessionId === sessionId) void navigate({ to: "/w/$workspaceId", params: { workspaceId } });
      }, ROW_REMOVE_MS);
      sendJson(`/workspaces/${workspaceId}/sessions/${sessionId}`, "DELETE")
        .then(() =>
          queryClient.setQueryData(workspacesQuery.queryKey, (workspaces) =>
            workspaces?.map((candidate) =>
              candidate.id === workspaceId
                ? { ...candidate, pinnedSessions: (candidate.pinnedSessions ?? []).filter((id) => id !== sessionId), archivedSessions: (candidate.archivedSessions ?? []).filter((id) => id !== sessionId) }
                : candidate,
            ),
          ),
        )
        .catch((error: Error) => {
          queryClient.setQueryData(sessionsKey, previous);
          window.alert(error.message);
        });
    },
    [workspaceOf, sessionOf, queryClient, sessionsKey, currentSessionId, navigate, workspaceId],
  );

  return useMemo(() => ({ togglePin, snooze, rename, saveName: (id, title) => void saveName(id, title), autoName: (id) => void autoName(id), remove }), [togglePin, snooze, rename, saveName, autoName, remove]);
};
