import { useQueries } from "@tanstack/react-query";
import { useEffect } from "react";
import { useShallow } from "zustand/react/shallow";
import { sessionsQuery } from "@/api/queries";
import type { Permission, Run, Workspace } from "@/api/types";
import { UNREAD_GRACE_MS } from "@/constants";
import { useRunsStore } from "@/live/runs-store";
import { useSidebarPrefsStore } from "@/stores/sidebar-prefs-store";
import { runAttention } from "@/utils/run-attention";
import { useSessionTabsStore } from "./session-tabs-store";
import type { SessionTab } from "./thread-types";

export type SessionTabStatus = "working" | "approval" | "question" | "error" | "unread" | "idle";

export const SESSION_TAB_STATUS_LABEL: Record<SessionTabStatus, string> = {
  working: "Trabajando",
  approval: "Esperando tu permiso",
  question: "Te hizo una pregunta",
  error: "El último turno falló",
  unread: "Terminó, sin leer",
  idle: "",
};

const BUSY_STATUSES = new Set<SessionTabStatus>(["working", "approval", "question"]);
export const isBusyStatus = (status: SessionTabStatus) => BUSY_STATUSES.has(status);

interface StatusInput {
  tabs: SessionTab[];
  workspaces: Workspace[];
  activeSessionId: string | null;
  runs: Record<string, Run>;
  permissions: Record<string, Permission>;
}

// What each tab shows at its end: the run going on in it (working, or waiting on a permission or an answer), an error
// on its last turn, or a reply you haven't seen yet. The same rules as the sidebar's session rows.
export const useSessionTabStatuses = ({ tabs, workspaces, activeSessionId, runs, permissions }: StatusInput) => {
  const { seenSessions, unreadMode } = useSidebarPrefsStore(useShallow((store) => ({ seenSessions: store.seenSessions, unreadMode: store.appearance.unreadMode })));
  const finishedRuns = useRunsStore((store) => store.finishedRuns);
  const erroredSessionIds = useSessionTabsStore((store) => store.erroredSessionIds);
  const markErrored = useSessionTabsStore((store) => store.markErrored);
  const workspaceIds = [...new Set(tabs.map((tab) => tab.workspaceId))];
  // Each workspace's sessions say when a tab's session last changed (refetched when one of its runs ends).
  const sessionLists = useQueries({ queries: workspaceIds.map((workspaceId) => sessionsQuery(workspaceId)) });

  // A run that ends with an error in a tab you aren't looking at keeps its red dot until you open it.
  const tabSessionIds = tabs.map((tab) => tab.sessionId).join(",");
  useEffect(() => {
    const open = new Set(tabSessionIds.split(","));
    for (const run of Object.values(finishedRuns)) if (run.state === "error" && run.sessionId && run.sessionId !== activeSessionId && open.has(run.sessionId)) markErrored(run.sessionId);
  }, [finishedRuns, activeSessionId, tabSessionIds, markErrored]);

  const lastModifiedOf = (tab: SessionTab) => {
    const index = workspaceIds.indexOf(tab.workspaceId);
    const fromList = sessionLists[index]?.data?.find((session) => session.sessionId === tab.sessionId)?.lastModified ?? 0;
    const fromRecent = workspaces.find((workspace) => workspace.id === tab.workspaceId)?.recentSessions?.find((recent) => recent.id === tab.sessionId)?.mtime ?? 0;
    return Math.max(fromList, fromRecent);
  };
  const runBySession = new Map(Object.values(runs).filter((run) => run.sessionId).map((run) => [run.sessionId, run]));

  const statusOf = (tab: SessionTab): SessionTabStatus => {
    const run = runBySession.get(tab.sessionId);
    if (run) return runAttention(run, permissions) ?? "working";
    if (erroredSessionIds.includes(tab.sessionId)) return "error";
    const seen = seenSessions[tab.sessionId];
    if (unreadMode !== "off" && tab.sessionId !== activeSessionId && seen !== undefined && lastModifiedOf(tab) > seen + UNREAD_GRACE_MS) return "unread";
    return "idle";
  };
  const activityOf = (tab: SessionTab) => runBySession.get(tab.sessionId)?.activity ?? "";
  return { statusOf, activityOf, lastModifiedOf };
};
