import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useShallow } from "zustand/react/shallow";
import { workspacesQuery } from "@/api/queries";
import type { Workspace } from "@/api/types";
import { DEFAULT_CATEGORIES } from "@/constants";
import { useDialogsStore } from "@/components/dialogs/dialogs-store";
import { useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { useNow } from "@/hooks/use-now";
import { useRunsStore } from "@/live/runs-store";
import { CONTEXT_MENU_EDGE_PX, CONTEXT_SUBMENU_ROOM_PX } from "./sidebar-constants";
import { sendJson } from "./sidebar-api";
import { useSidebarActionsStore } from "./sidebar-actions-store";
import { useSaveWorkspaceField } from "./use-save-workspace-field";
import { categoryOf } from "./workspace-status";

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
  const menuRef = useRef<HTMLDivElement>(null);
  const workspace = menu ? workspaces.data?.find((candidate) => candidate.id === menu.workspaceId) : undefined;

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
  const categories = [...new Set([...DEFAULT_CATEGORIES, ...(workspaces.data ?? []).map(categoryOfWorkspace)])];

  const moveTo = (target: Workspace, group: string) => {
    closeMenu();
    saveField({ workspaceId: target.id, changes: { group } });
  };
  const moveToNewCategory = (target: Workspace) => {
    closeMenu();
    const name = window.prompt("Nombre de la nueva categoría", "En pausa");
    if (name?.trim()) saveField({ workspaceId: target.id, changes: { group: name.trim() } });
  };
  const togglePin = (target: Workspace) => {
    closeMenu();
    saveField({ workspaceId: target.id, changes: { pinned: !target.pinned } });
  };
  const configure = (target: Workspace) => {
    closeMenu();
    openWorkspaceSettings(target.id);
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
