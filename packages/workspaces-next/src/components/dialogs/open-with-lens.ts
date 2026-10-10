import { apiRequest } from "@/api/client";
import type { Workspace } from "@/api/types";
import { notify } from "@/components/notify/notify";
import { escapeHtml } from "@/components/thread/utils/escape-html";
import { useDialogsStore } from "./dialogs-store";
import type { LensInfo } from "./dialogs-types";

// Abrir con Lens from the thread header: the project's page with the Lens toolbar, its "Enviar a" already pointing at
// this workspace (?lens-destino=…) and the session you opened it from (?lens-sesion=…), so Mochi's panel on that page
// talks to that same session. Without a dev URL, the workspace settings open on that field.
export const openWithLens = async (workspace: Workspace, sessionId?: string | null) => {
  const lens = await apiRequest<LensInfo>(`/workspaces/${workspace.id}/lens`).catch((error: unknown) => ({ error: error instanceof Error ? error.message : String(error) }));
  if ("error" in lens) return notify({ kind: "error", title: "No pude abrir Lens", body: escapeHtml(lens.error) });
  if (!lens.url) {
    notify({ kind: "info", title: "Falta la URL del proyecto", body: `Ponla en la configuración de ${escapeHtml(workspace.name)} (por ejemplo http://localhost:3000).` });
    useDialogsStore.getState().openWorkspaceSettings(workspace.id, true);
    return;
  }
  const url = new URL(lens.url);
  url.searchParams.set("lens-destino", lens.agentName);
  if (sessionId) url.searchParams.set("lens-sesion", sessionId);
  window.open(url.toString(), `lens-${workspace.id}`);
  notify({ kind: "info", title: `Lens abierto en ${workspace.name}`, body: `Lo que anotes con «Enviar a» llega a ${escapeHtml(lens.agentName)}.` });
};
