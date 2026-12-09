import type { useNavigate } from "@tanstack/react-router";
import { notify } from "@/components/notify/notify";
import { sendJson } from "@/components/sidebar/sidebar-api";
import { useSessionTabsStore } from "@/components/thread/session-tabs-store";

// The name the new session takes: its tab's, so the tab keeps reading the same.
const tabTitleOf = (sessionId: string) => useSessionTabsStore.getState().tabs.find((tab) => tab.sessionId === sessionId)?.title.trim() || undefined;

// A long session re-reads all of itself on every message; a fresh one that starts from its handoff costs far less.
export const continueInNewSession = async (workspaceId: string, sessionId: string, navigate: ReturnType<typeof useNavigate>) => {
  try {
    const run = await sendJson<{ sessionId: string | null }>(`/workspaces/${workspaceId}/sessions/${sessionId}/handoff`, "POST", { to: "claude", sameTitle: tabTitleOf(sessionId) });
    if (run?.sessionId) {
      useSessionTabsStore.getState().swapTabSession(sessionId, run.sessionId);
      void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId, sessionId: run.sessionId } });
    } else void navigate({ to: "/w/$workspaceId", params: { workspaceId } });
  } catch (error) {
    notify({ kind: "error", title: "No pude abrir la sesión nueva", body: error instanceof Error ? error.message : String(error) });
  }
};
