import type { useNavigate } from "@tanstack/react-router";
import { notify } from "@/components/notify/notify";
import { sendJson } from "@/components/sidebar/sidebar-api";
import { useSessionTabsStore } from "@/components/thread/session-tabs-store";

// The new session opens next to the one it came from, in the same group: the origin's group if it has one, or a new
// one named after it (with the next free color).
const joinOriginGroup = (sessionId: string) => {
  const { tabs, groupTab, updateGroup, joinNextTo } = useSessionTabsStore.getState();
  const origin = tabs.find((tab) => tab.sessionId === sessionId);
  if (!origin) return;
  let groupId = origin.groupId ?? null;
  if (!groupId) {
    groupId = groupTab(sessionId);
    if (groupId) updateGroup(groupId, { name: origin.title });
  }
  joinNextTo(groupId);
};

// The name the new session takes: its tab group's, when the origin is in one with a name.
const groupNameOf = (sessionId: string) => {
  const { tabs, groups } = useSessionTabsStore.getState();
  const groupId = tabs.find((tab) => tab.sessionId === sessionId)?.groupId;
  return groups.find((group) => group.id === groupId)?.name.trim() || undefined;
};

// A long session re-reads all of itself on every message; a fresh one that starts from its handoff costs far less.
export const continueInNewSession = async (workspaceId: string, sessionId: string, navigate: ReturnType<typeof useNavigate>) => {
  try {
    const run = await sendJson<{ sessionId: string | null }>(`/workspaces/${workspaceId}/sessions/${sessionId}/handoff`, "POST", { to: "claude", baseTitle: groupNameOf(sessionId) });
    if (run?.sessionId) {
      joinOriginGroup(sessionId);
      void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId, sessionId: run.sessionId } });
    } else void navigate({ to: "/w/$workspaceId", params: { workspaceId } });
  } catch (error) {
    notify({ kind: "error", title: "No pude abrir la sesión nueva", body: error instanceof Error ? error.message : String(error) });
  }
};
