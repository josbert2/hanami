import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { workspacesQuery } from "@/api/queries";
import { branchesQuery } from "@/components/environment/environment-queries";
import "@/styles/category-dialog.css";
import "@/styles/worktrees.css";
import { useSidebarActionsStore } from "./sidebar-actions-store";
import { createWorktreeWorkspace } from "./worktree-api";

// The folder the server puts it in (environment.mjs → worktreeFolder): <repo>-worktrees/<rama>.
const folderSlug = (branch: string) => branch.replace(/[^\w.-]+/g, "-");
const repoName = (path: string) => path.split("/").filter(Boolean).at(-1) ?? "";

// «Nuevo worktree»: rama, desde qué rama y un pedido opcional con el que Claude arranca ahí mismo.
export const NewWorktreeDialog = () => {
  const parentId = useSidebarActionsStore((store) => store.worktreeDialogFor);
  const close = useSidebarActionsStore((store) => store.closeWorktreeDialog);
  const parent = useQuery(workspacesQuery).data?.find((workspace) => workspace.id === parentId);
  const branches = useQuery({ ...branchesQuery(parentId ?? ""), enabled: Boolean(parentId) });
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [branch, setBranch] = useState("");
  const [from, setFrom] = useState("");
  const [prompt, setPrompt] = useState("");
  const [error, setError] = useState("");
  const [isBusy, setBusy] = useState(false);

  useEffect(() => {
    if (!parentId) return;
    setBranch("");
    setFrom("");
    setPrompt("");
    setError("");
    dialogRef.current?.showModal();
  }, [parentId]);

  if (!parentId || !parent) return null;
  const local = branches.data?.branches ?? [];
  const start = from || local.find((candidate) => candidate.isCurrent)?.name || parent.git?.branch || "";
  const dismiss = () => {
    dialogRef.current?.close();
    close();
  };
  const submit = async () => {
    const name = branch.trim();
    if (!name) return setError("Ponle nombre a la rama");
    setBusy(true);
    setError("");
    try {
      const { workspace } = await createWorktreeWorkspace(parent.id, { branch: name, from: start, prompt });
      queryClient.setQueryData(workspacesQuery.queryKey, (current) => (current ? [...current, workspace] : current));
      void queryClient.invalidateQueries({ queryKey: workspacesQuery.queryKey, exact: true });
      dismiss();
      void navigate({ to: "/w/$workspaceId", params: { workspaceId: workspace.id } });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure));
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <dialog
      ref={dialogRef}
      className="cat-dialog wt-dialog"
      aria-labelledby="wt-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
      onClick={(event) => event.target === event.currentTarget && dismiss()}
    >
      <form
        className="cat-form"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <div className="cat-head">
          <h2 id="wt-dialog-title">Nuevo worktree en {parent.name}</h2>
        </div>
        <p className="cat-note">Una copia aparte del repo en su propia rama. Claude trabaja ahí sin tocar tu carpeta principal.</p>
        <label className="cat-field">
          <span>Nombre de la rama</span>
          <input
            type="text"
            value={branch}
            onChange={(event) => setBranch(event.target.value.replace(/\s+/g, "-"))}
            placeholder="checkout-nuevo"
            autoComplete="off"
            spellCheck={false}
            aria-invalid={Boolean(error) || undefined}
            autoFocus
            className="wt-mono"
          />
        </label>
        <label className="cat-field">
          <span>Desde</span>
          <select className="wt-select wt-mono" value={start} onChange={(event) => setFrom(event.target.value)} disabled={!local.length}>
            {local.length ? (
              local.map((candidate) => (
                <option key={candidate.name} value={candidate.name}>
                  {candidate.name}
                  {candidate.isCurrent ? " (actual)" : ""}
                </option>
              ))
            ) : (
              <option value={start}>{start || "HEAD"}</option>
            )}
          </select>
        </label>
        <label className="cat-field">
          <span>Pedido para arrancar (opcional)</span>
          <textarea className="wt-prompt" value={prompt} onChange={(event) => setPrompt(event.target.value)} rows={3} placeholder="Qué tiene que hacer Claude en esta rama" />
        </label>
        {branch.trim() ? <code className="wt-path">{`${repoName(parent.path)}-worktrees/${folderSlug(branch.trim())}`}</code> : null}
        {error ? (
          <em className="cat-error" role="alert">
            {error}
          </em>
        ) : null}
        <div className="cat-actions">
          <span className="cat-spacer" />
          <button type="button" className="cat-btn" onClick={dismiss}>
            Cancelar
          </button>
          <button type="submit" className="cat-btn is-main" disabled={isBusy || !branch.trim()}>
            {isBusy ? "Creando…" : prompt.trim() ? "Crear y arrancar" : "Crear worktree"}
          </button>
        </div>
      </form>
    </dialog>,
    document.body,
  );
};
