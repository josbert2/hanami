import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useShallow } from "zustand/react/shallow";
import { sessionsQuery, workspacesQuery } from "@/api/queries";
import type { Workspace } from "@/api/types";
import { DEFAULT_CATEGORIES } from "@/constants";
import { useDialogsStore } from "@/components/dialogs/dialogs-store";
import { requestBotCreate } from "@/components/bots/bots-query";
import { useGrafoStore } from "@/components/views/grafo/grafo-store";
import { kbListQuery } from "@/components/views/kb/kb-queries";
import { useGoToView } from "@/hooks/use-go-to-view";
import { useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { useNow } from "@/hooks/use-now";
import { useRunsStore } from "@/live/runs-store";
import { CONTEXT_MENU_EDGE_PX, CONTEXT_SUBMENU_ROOM_PX } from "./sidebar-constants";
import { sendJson } from "./sidebar-api";
import { useSidebarActionsStore } from "./sidebar-actions-store";
import { useSaveWorkspaceField } from "./use-save-workspace-field";
import { useWorktreeActions } from "./use-worktree-actions";
import { categoryOf } from "./workspace-status";
import { useSidebarPrefsStore } from "@/stores/sidebar-prefs-store";

export const WorkspaceContextMenu = () => {
  const menu = useSidebarActionsStore((store) => store.workspaceMenu);
  const closeMenu = useSidebarActionsStore((store) => store.closeWorkspaceMenu);
  const workspaces = useQuery(workspacesQuery);
  const live = useRunsStore(useShallow((store) => ({ runs: store.runs, finishedRuns: store.finishedRuns, permissions: store.permissions })));
  const now = useNow();
  const currentWorkspaceId = useCurrentWorkspaceId();
  const openWorkspaceSettings = useDialogsStore((store) => store.openWorkspaceSettings);
  const { mutate: saveField } = useSaveWorkspaceField();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const goToView = useGoToView();
  const menuRef = useRef<HTMLDivElement>(null);
  const worktreeActions = useWorktreeActions();
  const workspace = menu ? workspaces.data?.find((candidate) => candidate.id === menu.workspaceId) : undefined;
  const kbCount = useQuery({ ...kbListQuery, enabled: Boolean(workspace) }).data?.filter((article) => article.workspace === workspace?.name).length ?? 0;

  useLayoutEffect(() => {
    const element = menuRef.current;
    if (!element || !menu) return;
    const width = element.offsetWidth;
    const height = element.offsetHeight;
    element.style.left = `${Math.min(menu.x, window.innerWidth - width - CONTEXT_MENU_EDGE_PX)}px`;
    element.style.top = `${Math.min(menu.y, window.innerHeight - height - CONTEXT_MENU_EDGE_PX)}px`;
    element.classList.toggle("opens-left", menu.x + width + CONTEXT_SUBMENU_ROOM_PX > window.innerWidth);
  }, [menu]);

  useEffect(() => {
    if (!menu) return;
    const closeOnOutside = (event: PointerEvent) => {
      if (!(event.target instanceof Node && menuRef.current?.contains(event.target))) closeMenu();
    };
    const closeOnEscape = (event: KeyboardEvent) => event.key === "Escape" && closeMenu();
    document.addEventListener("pointerdown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [menu, closeMenu]);

  const categoryOfWorkspace = (candidate: Workspace) => categoryOf(candidate, live, now, currentWorkspaceId);
  const customCategories = useSidebarPrefsStore((store) => store.customCategories);
  const categories = [...new Set([...DEFAULT_CATEGORIES, ...customCategories, ...(workspaces.data ?? []).map(categoryOfWorkspace)])];

  const moveTo = (target: Workspace, group: string) => {
    closeMenu();
    saveField({ workspaceId: target.id, changes: { group } });
  };
  const moveToNewCategory = (target: Workspace) => {
    closeMenu();
    useSidebarPrefsStore.getState().openCategoryDialog({ mode: "new", workspaceId: target.id });
  };
  const togglePin = (target: Workspace) => {
    closeMenu();
    saveField({ workspaceId: target.id, changes: { pinned: !target.pinned } });
  };
  // Un bot que nace combinado con este workspace: sus skills, agentes, MCP, CLAUDE.md y memoria (bots.mjs, linkBotToProject).
  const createBot = (target: Workspace) => {
    closeMenu();
    requestBotCreate({ name: target.name, description: `Sabe todo de ${target.name}: su código, sus skills y cómo se trabaja ahí.`, mascot: "H1", color: /^#[0-9a-f]{6}$/i.test(target.color ?? "") ? target.color! : "#a78bfa", fromWorkspace: { id: target.id, name: target.name } });
  };
  // Una sesión en ese workspace que repasa su contexto y crea o actualiza sus artículos en Conocimiento (kbSyncPrompt).
  const sendToKb = async (target: Workspace) => {
    closeMenu();
    await sendJson(`/kb/workspace/${encodeURIComponent(target.id)}`, "POST").catch(() => {});
    void navigate({ to: "/w/$workspaceId", params: { workspaceId: target.id } });
  };
  const openGrafo = (target: Workspace) => {
    closeMenu();
    useGrafoStore.getState().open(target.id);
    void goToView("grafo");
  };
  const worktreeAction = (action: (target: Workspace) => Promise<void>, target: Workspace) => {
    closeMenu();
    void action(target);
  };
  const configure = (target: Workspace) => {
    closeMenu();
    openWorkspaceSettings(target.id);
  };
  // Archiving the whole workspace takes it to «Archivados» (unpinned); its sessions and folder stay as they are.
  const toggleArchived = (target: Workspace) => {
    closeMenu();
    saveField({ workspaceId: target.id, changes: target.archived ? { archived: false } : { archived: true, pinned: false } });
  };
  // Every session of the workspace to its archived list at once (the open one included: you can still open it).
  const archiveAllSessions = async (target: Workspace) => {
    closeMenu();
    const sessions = await queryClient.fetchQuery(sessionsQuery(target.id)).catch(() => null);
    if (!sessions?.length) return;
    if (!window.confirm(`¿Archivar las ${sessions.length} sesiones de "${target.name}"? Siguen en la carpeta y puedes verlas en «Archivadas».`)) return;
    saveField({ workspaceId: target.id, changes: { archivedSessions: [...new Set([...(target.archivedSessions ?? []), ...sessions.map((session) => session.sessionId)])], pinnedSessions: [] } });
  };
  const remove = async (target: Workspace) => {
    closeMenu();
    if (!window.confirm(`¿Quitar "${target.name}" de Lens? La carpeta y sus sesiones no se borran.`)) return;
    await sendJson(`/workspaces/${target.id}`, "DELETE").catch(() => {});
    queryClient.setQueryData(workspacesQuery.queryKey, (current) => current?.filter((candidate) => candidate.id !== target.id));
    if (currentWorkspaceId === target.id) void navigate({ to: "/" });
  };

  return createPortal(
    <div ref={menuRef} className="ctx-menu" role="menu" hidden={!workspace} data-workspace={workspace?.id}>
      {workspace ? (
        <>
          <div className="ctx-title">{workspace.name}</div>
          <div className="ctx-sub">
            <button type="button" role="menuitem" className="ctx-item has-sub">
              Mover a{" "}
              <svg viewBox="0 0 24 24" width="12" height="12">
                <path d="m9 6 6 6-6 6" />
              </svg>
            </button>
            <div className="ctx-submenu" role="menu">
              {categories.map((category) => {
                const isCurrentCategory = categoryOfWorkspace(workspace) === category;
                return (
                  <button key={category} type="button" role="menuitemradio" className="ctx-item" data-ctx-move={category} aria-checked={isCurrentCategory} onClick={() => moveTo(workspace, category)}>
                    {category}
                    {isCurrentCategory ? <span className="ctx-check">✓</span> : null}
                  </button>
                );
              })}
              <i className="ctx-sep" />
              <button type="button" role="menuitem" className="ctx-item" data-ctx-new="" onClick={() => moveToNewCategory(workspace)}>
                Nueva categoría…
              </button>
            </div>
          </div>
          <button type="button" role="menuitem" className="ctx-item" data-ctx-pin="" onClick={() => togglePin(workspace)}>
            {workspace.pinned ? "Desfijar" : "Fijar arriba"}
          </button>
          <button type="button" role="menuitem" className="ctx-item" data-ctx-settings="" onClick={() => configure(workspace)}>
            Configurar…
          </button>
          {workspace.worktree ? (
            <>
              <i className="ctx-sep" />
              <button type="button" role="menuitem" className="ctx-item" onClick={() => worktreeAction(worktreeActions.merge, workspace)}>
                Fusionar a {workspace.worktree.base}…
              </button>
              <button type="button" role="menuitem" className="ctx-item" onClick={() => worktreeAction(worktreeActions.openPr, workspace)}>
                Abrir PR
              </button>
              <button type="button" role="menuitem" className="ctx-item is-danger" onClick={() => worktreeAction(worktreeActions.remove, workspace)}>
                Borrar worktree…
              </button>
              <i className="ctx-sep" />
            </>
          ) : workspace.git && !workspace.bot && !workspace.temporal ? (
            <button type="button" role="menuitem" className="ctx-item" title="Una copia aparte del repo en su propia rama, con sus propios chats" onClick={() => useSidebarActionsStore.getState().openWorktreeDialog(workspace.worktreeOf ?? workspace.id)}>
              Nuevo worktree…
            </button>
          ) : null}
          {workspace.bot ? null : (
            <button type="button" role="menuitem" className="ctx-item" data-ctx-bot="" onClick={() => createBot(workspace)}>
              Crear bot de este workspace…
            </button>
          )}
          <button type="button" role="menuitem" className="ctx-item" data-ctx-kb="" title="Una sesión repasa su código, memoria y lo aprendido, y crea o actualiza sus artículos" onClick={() => void sendToKb(workspace)}>
            {kbCount ? `Actualizar en Conocimiento (${kbCount})` : "Mandar a Conocimiento"}
          </button>
          {workspace.bot ? null : (
            <button type="button" role="menuitem" className="ctx-item" data-ctx-grafo="" title="El mapa de su código con Graphify: módulos, funciones y cómo se conectan" onClick={() => openGrafo(workspace)}>
              Ver grafo del proyecto
            </button>
          )}
          <i className="ctx-sep" />
          <button type="button" role="menuitem" className="ctx-item" data-ctx-archive-sessions="" onClick={() => void archiveAllSessions(workspace)}>
            Archivar todas sus sesiones…
          </button>
          <button type="button" role="menuitem" className="ctx-item" data-ctx-archive="" onClick={() => toggleArchived(workspace)}>
            {workspace.archived ? "Sacar de Archivados" : "Archivar workspace"}
          </button>
          <i className="ctx-sep" />
          <button type="button" role="menuitem" className="ctx-item is-danger" data-ctx-remove="" onClick={() => void remove(workspace)}>
            Quitar de Lens
          </button>
        </>
      ) : null}
    </div>,
    document.body,
  );
};
