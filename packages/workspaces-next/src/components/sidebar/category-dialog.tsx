import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { workspacesQuery } from "@/api/queries";
import type { Workspace } from "@/api/types";
import { ARCHIVED_GROUP, DEFAULT_CATEGORIES, PINNED_GROUP, UNGROUPED_GROUP } from "@/constants";
import { useNow } from "@/hooks/use-now";
import { useRunsStore } from "@/live/runs-store";
import { useShallow } from "zustand/react/shallow";
import { useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { useSidebarPrefsStore } from "@/stores/sidebar-prefs-store";
import "@/styles/category-dialog.css";
import { useSaveWorkspaceField } from "./use-save-workspace-field";
import { categoryOf } from "./workspace-status";

// The palette of the category dot: the same hues the app already uses for states and workspaces.
export const CATEGORY_COLORS = [
  { id: "", label: "Sin color" },
  { id: "#d4f36b", label: "Lima" },
  { id: "#DEDAF4", label: "Ámbar" },
  { id: "#fb7185", label: "Coral" },
  { id: "#f472b6", label: "Rosa" },
  { id: "#a78bfa", label: "Violeta" },
  { id: "#60a5fa", label: "Azul" },
  { id: "#22d3ee", label: "Cian" },
  { id: "#34d399", label: "Verde" },
];
const FIXED = [PINNED_GROUP, ARCHIVED_GROUP, UNGROUPED_GROUP, ...DEFAULT_CATEGORIES];
const FALLBACK_GROUP = "En curso";

const Initial = ({ workspace }: { workspace: Workspace }) => (
  <span className="cat-ws-initial" style={{ background: `color-mix(in srgb, ${workspace.color ?? "#888"} 22%, #262626)`, color: workspace.color ?? "#ccc" }} aria-hidden="true">
    {workspace.name.trim().charAt(0).toUpperCase() || "?"}
  </span>
);

// «Nueva categoría» / «Editar categoría»: name, color, pinned on top and which workspaces go in, all in one place.
export const CategoryDialog = () => {
  const request = useSidebarPrefsStore((store) => store.categoryDialog);
  const customCategories = useSidebarPrefsStore((store) => store.customCategories);
  const workspaces = useQuery(workspacesQuery).data ?? [];
  const live = useRunsStore(useShallow((store) => ({ runs: store.runs, finishedRuns: store.finishedRuns, permissions: store.permissions })));
  const now = useNow();
  const currentWorkspaceId = useCurrentWorkspaceId();
  const { mutate: saveField } = useSaveWorkspaceField();
  const dialogRef = useRef<HTMLDialogElement>(null);

  const previous = request?.mode === "edit" ? request.name : null;
  // Fijados, En curso, En pausa, Terminados: their name stays; color and which workspaces go in can change.
  const isFixed = previous !== null && FIXED.includes(previous);
  const isPinnedGroup = previous === PINNED_GROUP;
  const candidates = workspaces.filter((workspace) => !workspace.bot && !workspace.project && !workspace.archived && !workspace.temporal);
  const [name, setName] = useState("");
  const [color, setColor] = useState("");
  const [onTop, setOnTop] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  const [isConfirmingRemove, setConfirmingRemove] = useState(false);
  const isMemberOf = (workspace: Workspace, group: string) =>
    group === PINNED_GROUP ? Boolean(workspace.pinned) : FIXED.includes(group) ? !workspace.pinned && categoryOf(workspace, live, now, currentWorkspaceId) === group : workspace.group === group;
  const candidatesRef = useRef(candidates);
  candidatesRef.current = candidates;
  const isMemberRef = useRef(isMemberOf);
  isMemberRef.current = isMemberOf;

  useEffect(() => {
    if (!request) return;
    const editing = request.mode === "edit" ? request.name : null;
    const style = editing ? (useSidebarPrefsStore.getState().categoryStyles[editing] ?? {}) : {};
    setName(editing ?? "");
    setColor(style.color ?? "");
    setOnTop(Boolean(style.onTop));
    setChosen(editing ? candidatesRef.current.filter((workspace) => isMemberRef.current(workspace, editing)).map((workspace) => workspace.id) : request.mode === "new" && request.workspaceId ? [request.workspaceId] : []);
    setConfirmingRemove(false);
    // only when it opens (fresh lists, read once): a refresh while it's open doesn't reset what you picked
    dialogRef.current?.showModal();
  }, [request]);

  if (!request) return null;
  const close = () => {
    dialogRef.current?.close();
    useSidebarPrefsStore.getState().closeCategoryDialog();
  };
  const trimmed = name.trim();
  const taken = trimmed !== previous && (FIXED.some((fixed) => fixed.toLowerCase() === trimmed.toLowerCase()) || customCategories.some((own) => own !== previous && own.toLowerCase() === trimmed.toLowerCase()));
  const error = taken ? "Ya hay una categoría con ese nombre." : "";
  const groupLabel = (workspace: Workspace) => (workspace.pinned ? PINNED_GROUP : categoryOf(workspace, live, now, currentWorkspaceId));
  const wasMember = (workspace: Workspace) => previous !== null && isMemberOf(workspace, previous);

  const save = () => {
    if (isFixed && previous) {
      useSidebarPrefsStore.getState().setCategoryStyle(previous, color ? { color } : {});
      for (const workspace of candidates) {
        const isIn = chosen.includes(workspace.id);
        if (isPinnedGroup) {
          if (isIn !== Boolean(workspace.pinned)) saveField({ workspaceId: workspace.id, changes: { pinned: isIn } });
        } else if (isIn && !wasMember(workspace)) saveField({ workspaceId: workspace.id, changes: { group: previous, pinned: false } });
      }
      close();
      return;
    }
    if (!trimmed || taken) return;
    useSidebarPrefsStore.getState().saveCategory(previous, trimmed, { ...(color ? { color } : {}), ...(onTop ? { onTop } : {}) });
    for (const workspace of candidates) {
      const isIn = chosen.includes(workspace.id);
      const wasIn = wasMember(workspace);
      if (isIn && (!wasIn || trimmed !== previous || workspace.pinned)) saveField({ workspaceId: workspace.id, changes: { group: trimmed, pinned: false } });
      else if (!isIn && wasIn) saveField({ workspaceId: workspace.id, changes: { group: FALLBACK_GROUP } });
    }
    close();
  };
  const remove = () => {
    if (!previous) return;
    useSidebarPrefsStore.getState().removeCategory(previous);
    for (const workspace of candidates) if (workspace.group === previous) saveField({ workspaceId: workspace.id, changes: { group: FALLBACK_GROUP } });
    close();
  };
  const toggle = (workspaceId: string) => setChosen((current) => (current.includes(workspaceId) ? current.filter((id) => id !== workspaceId) : [...current, workspaceId]));

  return createPortal(
    <dialog
      ref={dialogRef}
      className="cat-dialog"
      aria-labelledby="cat-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => event.target === event.currentTarget && close()}
    >
      <form
        className="cat-form"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <header className="cat-head">
          <h2 id="cat-dialog-title">{isFixed ? previous : previous ? "Editar categoría" : "Nueva categoría"}</h2>
          <span className="cat-preview" aria-hidden="true">
            <i style={color ? { background: color } : undefined} data-empty={!color || undefined} />
            {trimmed || "Sin nombre"}
          </span>
        </header>

        {isFixed ? (
          <p className="cat-note">{isPinnedGroup ? "Los fijados van siempre arriba. Marca los workspaces que quieres tener a mano." : "Es una categoría de Workspaces: su nombre no cambia, pero sí su color y qué workspaces la usan."}</p>
        ) : (
        <label className="cat-field">
          <span>Nombre</span>
          <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Clientes, Personal, Ideas…" maxLength={40} autoFocus autoComplete="off" aria-invalid={Boolean(error)} aria-describedby={error ? "cat-name-error" : undefined} />
          {error ? (
            <em id="cat-name-error" className="cat-error">
              {error}
            </em>
          ) : null}
        </label>
        )}

        <fieldset className="cat-field">
          <legend>Color</legend>
          <div className="cat-swatches" role="radiogroup" aria-label="Color">
            {CATEGORY_COLORS.map((swatch) => (
              <button key={swatch.id || "none"} type="button" role="radio" aria-checked={color === swatch.id} aria-label={swatch.label} data-tip={swatch.label} className={swatch.id ? "cat-swatch" : "cat-swatch is-none"} style={swatch.id ? { background: swatch.id } : undefined} onClick={() => setColor(swatch.id)} />
            ))}
          </div>
        </fieldset>

        {isFixed ? null : (
        <label className="cat-switch">
          <span>
            <b>Fijar arriba</b>
            <em>Va justo debajo de Fijados, antes que las demás.</em>
          </span>
          <input type="checkbox" role="switch" checked={onTop} onChange={(event) => setOnTop(event.target.checked)} />
        </label>
        )}

        <fieldset className="cat-field">
          <legend>
            Workspaces <small>{chosen.length ? `${chosen.length} elegido${chosen.length === 1 ? "" : "s"}` : "ninguno todavía"}</small>
          </legend>
          {candidates.length ? (
            <ul className="cat-ws-list">
              {candidates.map((workspace) => {
                const isIn = chosen.includes(workspace.id);
                // a fixed category other than Fijados can take workspaces in, not send them nowhere
                const isLocked = isFixed && !isPinnedGroup && wasMember(workspace);
                return (
                  <li key={workspace.id}>
                    <label className="cat-ws" data-on={isIn || undefined}>
                      <input type="checkbox" checked={isIn} disabled={isLocked} onChange={() => toggle(workspace.id)} />
                      <Initial workspace={workspace} />
                      <span className="cat-ws-name">{workspace.name}</span>
                      <span className="cat-ws-from">{isIn ? (isPinnedGroup ? "fijado" : trimmed || "aquí") : groupLabel(workspace)}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="cat-empty">No hay workspaces para mover todavía.</p>
          )}
        </fieldset>

        <footer className="cat-actions">
          {previous && !isFixed ? (
            isConfirmingRemove ? (
              <span className="cat-remove-confirm">
                ¿Quitarla? Sus workspaces vuelven a «En curso».
                <button type="button" className="cat-btn is-danger" onClick={remove}>
                  Quitar
                </button>
              </span>
            ) : (
              <button type="button" className="cat-btn is-quiet" onClick={() => setConfirmingRemove(true)}>
                Quitar categoría
              </button>
            )
          ) : null}
          <span className="cat-spacer" />
          <button type="button" className="cat-btn" onClick={close}>
            Cancelar
          </button>
          <button type="submit" className="cat-btn is-main" disabled={!isFixed && (!trimmed || Boolean(error))}>
            {previous ? "Guardar" : "Crear categoría"}
          </button>
        </footer>
      </form>
    </dialog>,
    document.body,
  );
};
