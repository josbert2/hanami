import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { ApiError } from "@/api/client";
import { workspacesQuery } from "@/api/queries";
import type { Workspace } from "@/api/types";
import { confirmAction } from "@/components/dialogs/confirm-dialog";
import { notify } from "@/components/notify/notify";
import { escapeHtml } from "@/components/thread/utils/escape-html";
import { useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { mergeWorktree, openWorktreePr, removeWorktree, worktreeStatusQuery } from "./worktree-api";

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

// Fusionar, abrir PR y borrar un worktree (menú de su fila). Fusionar y borrar piden confirmación con lo que va a pasar.
export const useWorktreeActions = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const currentWorkspaceId = useCurrentWorkspaceId();

  const merge = async (target: Workspace) => {
    if (!target.worktree) return;
    const { branch, base } = target.worktree;
    const isConfirmed = await confirmAction({
      title: `¿Fusiono ${branch} en ${base}?`,
      detail: (
        <p>
          Hace un merge de <code>{branch}</code> en <code>{base}</code>, en la carpeta principal del repo. Si hay conflictos, no cambia nada. El worktree queda; lo borras después.
        </p>
      ),
      confirmLabel: `Fusionar a ${base}`,
    });
    if (!isConfirmed) return;
    try {
      await mergeWorktree(target.id);
      notify({ kind: "finished", title: `Fusionado a ${base}`, body: `<code>${escapeHtml(branch)}</code> ya está en <code>${escapeHtml(base)}</code>.` });
    } catch (error) {
      notify({ kind: "error", title: "No se pudo fusionar", body: escapeHtml(messageOf(error)) });
    }
    void queryClient.invalidateQueries({ queryKey: worktreeStatusQuery(target.id).queryKey });
  };

  const openPr = async (target: Workspace) => {
    if (!target.worktree) return;
    notify({ kind: "info", title: `Abriendo el PR de ${target.worktree.branch}…` });
    try {
      const { url, existing } = await openWorktreePr(target.id);
      window.open(url, "_blank", "noopener");
      notify({ kind: "finished", title: existing ? "Ese PR ya existía" : "PR abierto", body: `<code>${escapeHtml(url)}</code>` });
    } catch (error) {
      notify({ kind: "error", title: "No se pudo abrir el PR", body: escapeHtml(messageOf(error)) });
    }
  };

  const remove = async (target: Workspace) => {
    if (!target.worktree) return;
    const { branch } = target.worktree;
    const isConfirmed = await confirmAction({
      title: `¿Borro el worktree ${branch}?`,
      detail: (
        <p>
          Borra su carpeta y lo quita de la barra, con sus chats. La rama <code>{branch}</code> se borra solo si ya está fusionada; si no, queda con sus commits.
        </p>
      ),
      confirmLabel: "Borrar worktree",
    });
    if (!isConfirmed) return;
    const attempt = async (force: boolean): Promise<void> => {
      try {
        const { branchDeleted } = await removeWorktree(target.id, force);
        queryClient.setQueryData(workspacesQuery.queryKey, (current) => current?.filter((candidate) => candidate.id !== target.id));
        void queryClient.invalidateQueries({ queryKey: workspacesQuery.queryKey, exact: true });
        if (currentWorkspaceId === target.id) void navigate(target.worktreeOf ? { to: "/w/$workspaceId", params: { workspaceId: target.worktreeOf } } : { to: "/" });
        notify({ kind: "finished", title: "Worktree borrado", body: branchDeleted ? `También la rama <code>${escapeHtml(branch)}</code>.` : `La rama <code>${escapeHtml(branch)}</code> quedó: no está fusionada.` });
      } catch (error) {
        if (!force && error instanceof ApiError && error.message === "dirty") {
          const isForced = await confirmAction({
            title: `${branch} tiene cambios sin commitear`,
            detail: <p>Si lo borras igual, esos cambios se pierden y no se pueden recuperar.</p>,
            confirmLabel: "Borrar con los cambios",
          });
          if (isForced) return attempt(true);
          return;
        }
        notify({ kind: "error", title: "No se pudo borrar el worktree", body: escapeHtml(messageOf(error)) });
      }
    };
    await attempt(false);
  };

  return { merge, openPr, remove };
};
