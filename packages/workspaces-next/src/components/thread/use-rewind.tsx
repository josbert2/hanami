import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { apiRequest } from "@/api/client";
import { workspacesQuery } from "@/api/queries";
import { composerWorkspaceQuery } from "@/components/composer/composer-queries";
import { composerActions } from "@/components/composer/composer-store";
import { promptElement } from "@/components/composer/utils/prompt-element";
import { confirmAction } from "@/components/dialogs/confirm-dialog";
import { notify } from "@/components/notify/notify";
import { REWIND_FILES_SHOWN } from "./thread-constants";
import { escapeHtml } from "./utils/escape-html";

interface CheckpointChange {
  status: string;
  path: string;
}

interface CheckpointPreview {
  changes: CheckpointChange[];
  checkpoint: { text: string };
}

interface CheckpointRestore {
  restored: number;
  deleted?: number;
}

const CHANGE_LABELS: Record<string, string> = { M: "vuelve como estaba", D: "se recupera", A: "se borra (lo creó después)" };

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error));

// Your message goes back in the composer, ready to fix and send again.
const putPromptBack = (text: string) => {
  if (!text) return false;
  composerActions().setText(text);
  requestAnimationFrame(() => {
    const prompt = promptElement();
    prompt?.focus();
    prompt?.setSelectionRange(text.length, text.length);
  });
  return true;
};

// "Editar desde acá": the files go back to how they were before that request (after a confirm listing them) and
// the request returns to the composer.
export const useRewind = (workspaceId: string | null) => {
  const queryClient = useQueryClient();
  return useCallback(
    async (checkpointId: string, _userItemId: string, text: string) => {
      if (!workspaceId) return;
      const base = `/workspaces/${workspaceId}/checkpoints/${checkpointId}`;
      const preview = await apiRequest<CheckpointPreview>(`${base}/preview`).catch((error: unknown) => ({ error: errorMessage(error) }));
      if ("error" in preview) return notify({ kind: "error", title: "No se pudo volver atrás", body: escapeHtml(preview.error) });
      if (!preview.changes.length) {
        const isBack = putPromptBack(text);
        return notify({ kind: "info", title: "No había archivos que deshacer", body: `Los archivos ya estaban como antes de ese pedido.${isBack ? " Tu pedido volvió al composer para corregirlo." : ""}` });
      }
      const hiddenCount = preview.changes.length - REWIND_FILES_SHOWN;
      const isConfirmed = await confirmAction({
        title: "¿Vuelvo los archivos a antes de este pedido?",
        detail: (
          <>
            <blockquote>{preview.checkpoint.text}</blockquote>
            <ul className="confirm-files">
              {preview.changes.slice(0, REWIND_FILES_SHOWN).map((change) => (
                <li key={change.path}>
                  <i>{change.status}</i> {change.path} <span>{CHANGE_LABELS[change.status] ?? "cambia"}</span>
                </li>
              ))}
              {hiddenCount > 0 ? <li>{`y ${hiddenCount} más`}</li> : null}
            </ul>
            <p>Los commits que se hayan hecho después no se tocan.</p>
          </>
        ),
        confirmLabel: "Volver y editar",
      });
      if (!isConfirmed) return;
      const result = await apiRequest<CheckpointRestore>(`${base}/restore`, { method: "POST" }).catch((error: unknown) => ({ error: errorMessage(error) }));
      if ("error" in result) return notify({ kind: "error", title: "No se pudo volver atrás", body: escapeHtml(result.error) });
      const isBack = putPromptBack(text);
      const deleted = result.deleted ? ` y ${result.deleted} ${result.deleted === 1 ? "borrado" : "borrados"}` : "";
      notify({
        kind: "finished",
        title: "Listo, volviste atrás",
        body: `${result.restored} ${result.restored === 1 ? "archivo restaurado" : "archivos restaurados"}${deleted}.${isBack ? " Tu pedido volvió al composer para corregirlo." : ""}`,
      });
      void queryClient.invalidateQueries({ queryKey: composerWorkspaceQuery(workspaceId).queryKey });
      void queryClient.invalidateQueries({ queryKey: workspacesQuery.queryKey });
    },
    [queryClient, workspaceId],
  );
};
