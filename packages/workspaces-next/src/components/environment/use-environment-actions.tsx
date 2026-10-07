import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useCallback, useState } from "react";
import { apiRequest } from "@/api/client";
import { workspacesQuery } from "@/api/queries";
import type { Workspace } from "@/api/types";
import { composerWorkspaceQuery } from "@/components/composer/composer-queries";
import { confirmAction } from "@/components/dialogs/confirm-dialog";
import { notify } from "@/components/notify/notify";
import { useSidePanelStore } from "@/components/side-panel/side-panel-store";
import { markRemoteFresh, pullRemote, pushBranch, remoteQuery } from "@/components/sync-dot/sync-dot-queries";
import { escapeHtml } from "@/components/thread/utils/escape-html";
import { checkoutBranch, createWorktree, environmentQuery, openInEditor, suggestWorktree } from "./environment-queries";
import type { EnvironmentEditor, GitEnvironment } from "./environment-types";

export type BusyRow = "editor" | "worktree" | "branch" | "push" | null;

export interface EnvironmentFailure {
  title: string;
  output: string;
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

// The folder the server derives from the branch (environment.mjs → worktreeFolder): same slug rule.
const folderSlug = (branch: string) => branch.trim().replace(/[^\w.-]+/g, "-");

// The worktree dialog edits its own copy of the name; the confirm dialog only answers yes or no.
const WorktreeForm = ({ draft, path, from }: { draft: { branch: string; addWorkspace: boolean }; path: string; from: string | null }) => {
  const [branch, setBranch] = useState(draft.branch);
  const folder = `${path.replace(/[^/]+$/, "")}${folderSlug(branch) || "…"}`;
  return (
    <div className="env-confirm-form">
      <p>
        Crea una rama nueva desde <code>{from ?? "HEAD"}</code> y la deja en su propia carpeta (<code>git worktree add</code>). Tu carpeta actual no se toca.
      </p>
      <label className="env-confirm-field">
        <span>Rama</span>
        <input
          type="text"
          value={branch}
          spellCheck={false}
          autoComplete="off"
          onChange={(event) => {
            draft.branch = event.target.value;
            setBranch(event.target.value);
          }}
        />
      </label>
      <p className="env-confirm-path">
        Carpeta: <code>{folder}</code>
      </p>
      <label className="env-confirm-check">
        <input type="checkbox" defaultChecked={draft.addWorkspace} onChange={(event) => (draft.addWorkspace = event.target.checked)} />
        <span>Agregarlo como workspace y abrirlo</span>
      </label>
    </div>
  );
};

export const useEnvironmentActions = (workspace: Workspace, hasActiveRun: boolean) => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [busy, setBusy] = useState<BusyRow>(null);
  const [failure, setFailure] = useState<EnvironmentFailure | null>(null);
  const workspaceId = workspace.id;
  const clearFailure = useCallback(() => setFailure(null), []);

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: environmentQuery(workspaceId).queryKey });
    void queryClient.invalidateQueries({ queryKey: composerWorkspaceQuery(workspaceId).queryKey });
    void queryClient.invalidateQueries({ queryKey: remoteQuery(workspaceId).queryKey });
    void queryClient.invalidateQueries({ queryKey: workspacesQuery.queryKey, exact: true });
  };

  const attempt = async (row: BusyRow, title: string, action: () => Promise<void>) => {
    setBusy(row);
    setFailure(null);
    try {
      await action();
    } catch (error) {
      setFailure({ title, output: messageOf(error) });
    } finally {
      setBusy(null);
    }
  };

  const openEditor = (editor: EnvironmentEditor, path?: string) =>
    attempt("editor", `No se pudo abrir ${editor.label}`, async () => {
      await openInEditor(workspaceId, editor.id, path);
    });

  const openDefaultEditor = (editors: EnvironmentEditor[], path?: string) => {
    const preferred = editors.find((editor) => editor.id === "vscode" && editor.available) ?? editors.find((editor) => editor.available);
    if (preferred) return openEditor(preferred, path);
    setFailure({ title: "No hay editor", output: "No encontré VS Code ni otro editor en el PATH del servidor." });
  };

  const copyPath = (path: string) => {
    void navigator.clipboard?.writeText(path).then(
      () => notify({ kind: "info", title: "Ruta copiada", body: `<code>${escapeHtml(path)}</code>` }),
      () => setFailure({ title: "No se pudo copiar", output: path }),
    );
  };

  const push = async (environment: GitEnvironment) => {
    const { ahead, upstream } = environment.push;
    const target = upstream ?? `origin/${environment.branch}`;
    const isConfirmed = await confirmAction({
      title: `¿Hago push de ${plural(ahead, "commit")} a ${target}?`,
      detail: (
        <p>
          {upstream ? (
            <>
              Es un <code>git push</code> normal: sube tus commits a <code>{upstream}</code>. Si el remoto tiene cambios que no tienes, git lo rechaza y te dice por qué; no se fuerza nada.
            </>
          ) : (
            <>
              La rama <code>{environment.branch}</code> todavía no existe en el remoto: se crea con <code>git push -u origin HEAD</code>.
            </>
          )}
        </p>
      ),
      confirmLabel: "Hacer push",
    });
    if (!isConfirmed) return;
    await attempt("push", "Git no pudo hacer push", async () => {
      const result = await pushBranch(workspaceId);
      refresh();
      if (!result.ok) throw new Error(result.output || "Git rechazó el push");
      notify({ kind: "finished", title: "Push hecho", body: `${escapeHtml(plural(ahead, "commit"))} en ${escapeHtml(target)}.` });
    });
  };

  const pull = async (environment: GitEnvironment) => {
    const { behind, upstream } = environment.push;
    const isConfirmed = await confirmAction({
      title: `¿Traigo ${plural(behind, "cambio")} de ${upstream}?`,
      detail: (
        <p>
          Es un <code>git pull --ff-only</code>: solo avanza tu rama, no mezcla ni pisa nada. Si tienes cambios que chocan o las ramas se separaron, git no hace nada y te dice por qué.
        </p>
      ),
      confirmLabel: "Traer cambios",
    });
    if (!isConfirmed) return;
    await attempt("push", "Git no pudo traer los cambios", async () => {
      const result = await pullRemote(workspaceId);
      refresh();
      if (!result.ok) throw new Error(result.output || "Git rechazó el pull");
      notify({ kind: "finished", title: "Cambios traídos", body: `Tu rama quedó al día con ${escapeHtml(upstream)}.` });
    });
  };

  // A fetch (the server's /remote?fresh), then the panel rereads ahead/behind from the updated refs.
  const fetchRemote = () =>
    attempt("push", "No se pudo consultar el remoto", async () => {
      markRemoteFresh(workspaceId);
      await queryClient.fetchQuery({ ...remoteQuery(workspaceId), staleTime: 0 });
      refresh();
    });

  const checkout = async (environment: GitEnvironment, branch: string) => {
    const dirty = environment.changes.files;
    if (dirty || hasActiveRun) {
      const isConfirmed = await confirmAction({
        title: `¿Cambio a la rama ${branch}?`,
        detail: (
          <>
            {dirty ? (
              <p>
                Tienes <b>{plural(dirty, "archivo")} sin commitear</b> en <code>{environment.branch ?? environment.head}</code>. Git se los lleva a <code>{branch}</code> si no chocan; si chocan, no cambia de rama y te dice
                qué archivos. Nada se borra.
              </p>
            ) : null}
            {hasActiveRun ? <p>Claude está trabajando en este workspace: va a seguir sobre los archivos de la rama nueva.</p> : null}
          </>
        ),
        confirmLabel: "Cambiar de rama",
      });
      if (!isConfirmed) return false;
    }
    let isDone = false;
    await attempt("branch", `Git no pudo cambiar a ${branch}`, async () => {
      try {
        await checkoutBranch(workspaceId, branch, true);
      } finally {
        refresh();
      }
      isDone = true;
      notify({ kind: "finished", title: "Rama cambiada", body: `Ahora estás en <code>${escapeHtml(branch)}</code>.` });
    });
    return isDone;
  };

  const setupWorktree = async (environment: GitEnvironment) => {
    let suggestion;
    try {
      setBusy("worktree");
      suggestion = await suggestWorktree(workspaceId);
    } catch (error) {
      setFailure({ title: "No se pudo preparar el worktree", output: messageOf(error) });
      return;
    } finally {
      setBusy(null);
    }
    const draft = { branch: suggestion.branch, addWorkspace: true };
    const isConfirmed = await confirmAction({
      title: `¿Creo el worktree ${suggestion.branch}?`,
      detail: <WorktreeForm draft={draft} path={suggestion.path} from={suggestion.from ?? environment.branch} />,
      confirmLabel: "Crear worktree",
    });
    if (!isConfirmed) return;
    await attempt("worktree", "Git no pudo crear el worktree", async () => {
      const created = await createWorktree(workspaceId, draft.branch.trim());
      refresh();
      if (!draft.addWorkspace) {
        notify({ kind: "finished", title: "Worktree creado", body: `<code>${escapeHtml(created.path)}</code>` });
        return;
      }
      const added = await apiRequest<Workspace>("/workspaces", {
        method: "POST",
        body: { path: created.path, name: `${workspace.name} · ${created.branch}`, group: workspace.group },
      });
      await queryClient.invalidateQueries({ queryKey: workspacesQuery.queryKey, exact: true });
      notify({ kind: "finished", title: "Worktree listo", body: `Rama <code>${escapeHtml(created.branch)}</code> en su propio workspace.` });
      void navigate({ to: "/w/$workspaceId", params: { workspaceId: added.id } });
    });
  };

  const openChanges = () => {
    const sidePanel = useSidePanelStore.getState();
    sidePanel.setOpen(true);
    sidePanel.setSurface("diff");
  };

  const goToWorkspace = (targetId: string) => void navigate({ to: "/w/$workspaceId", params: { workspaceId: targetId } });

  return {
    busy,
    failure,
    clearFailure,
    refresh,
    openEditor,
    openDefaultEditor,
    copyPath,
    push,
    pull,
    fetchRemote,
    checkout,
    setupWorktree,
    openChanges,
    goToWorkspace,
  };
};

export type EnvironmentActions = ReturnType<typeof useEnvironmentActions>;
