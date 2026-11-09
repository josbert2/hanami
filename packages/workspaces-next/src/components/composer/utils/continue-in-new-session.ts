import type { useNavigate } from "@tanstack/react-router";
import { notify } from "@/components/notify/notify";
import { sendJson } from "@/components/sidebar/sidebar-api";

// A long session re-reads all of itself on every message; a fresh one that starts from its handoff costs far less.
export const continueInNewSession = async (workspaceId: string, sessionId: string, navigate: ReturnType<typeof useNavigate>) => {
  try {
    const run = await sendJson<{ sessionId: string | null }>(`/workspaces/${workspaceId}/sessions/${sessionId}/handoff`, "POST", { to: "claude" });
    if (run?.sessionId) void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId, sessionId: run.sessionId } });
    else void navigate({ to: "/w/$workspaceId", params: { workspaceId } });
  } catch (error) {
    notify({ kind: "error", title: "No pude abrir la sesión nueva", body: error instanceof Error ? error.message : String(error) });
  }
};
