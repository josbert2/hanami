import type { useNavigate } from "@tanstack/react-router";
import { composerActions } from "@/components/composer/composer-store";
import { notify } from "@/components/notify/notify";
import { sendJson } from "@/components/sidebar/sidebar-api";

// "Bifurcar desde acá": the new session ends just before this request, which comes back to the composer to ask again.
export const forkSessionFrom = async (workspaceId: string, sessionId: string, messageId: string, text: string, navigate: ReturnType<typeof useNavigate>) => {
  try {
    const fork = await sendJson<{ sessionId: string }>(`/workspaces/${workspaceId}/sessions/${sessionId}/fork`, "POST", { messageId });
    await navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId, sessionId: fork.sessionId } });
    if (text) requestAnimationFrame(() => composerActions().setText(text));
    notify({ kind: "info", title: "Sesión bifurcada", body: "Sigue desde antes de ese pedido. Tu pedido está en el composer para cambiarlo." });
  } catch (error) {
    notify({ kind: "error", title: "No pude bifurcar la sesión", body: error instanceof Error ? error.message : String(error) });
  }
};
