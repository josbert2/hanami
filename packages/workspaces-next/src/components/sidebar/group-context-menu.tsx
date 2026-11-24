import { useQuery } from "@tanstack/react-query";
import { useEffect, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { workspacesQuery } from "@/api/queries";
import { useSidebarPrefsStore } from "@/stores/sidebar-prefs-store";
import { CONTEXT_MENU_EDGE_PX } from "./sidebar-constants";
import { useSaveWorkspaceField } from "./use-save-workspace-field";

export interface GroupMenuAnchor {
  name: string;
  x: number;
  y: number;
}

// Right click on one of your categories: edit it (name, color, on top, its workspaces) or remove it (they go back to «En curso»).
export const GroupContextMenu = ({ anchor, onClose }: { anchor: GroupMenuAnchor; onClose: () => void }) => {
  const workspaces = useQuery(workspacesQuery).data ?? [];
  const { mutate: saveField } = useSaveWorkspaceField();
  const menuRef = useRef<HTMLDivElement>(null);
  const members = workspaces.filter((workspace) => workspace.group === anchor.name);

  useLayoutEffect(() => {
    const element = menuRef.current;
    if (!element) return;
    element.style.left = `${Math.min(anchor.x, window.innerWidth - element.offsetWidth - CONTEXT_MENU_EDGE_PX)}px`;
    element.style.top = `${Math.min(anchor.y, window.innerHeight - element.offsetHeight - CONTEXT_MENU_EDGE_PX)}px`;
  }, [anchor]);
  useEffect(() => {
    const closeOnOutside = (event: PointerEvent) => {
      if (!(event.target instanceof Node && menuRef.current?.contains(event.target))) onClose();
    };
    const closeOnEscape = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    document.addEventListener("pointerdown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [onClose]);

  const edit = () => {
    onClose();
    useSidebarPrefsStore.getState().openCategoryDialog({ mode: "edit", name: anchor.name });
  };
  const remove = () => {
    onClose();
    const detail = members.length ? ` ${members.length === 1 ? "Su workspace vuelve" : `Sus ${members.length} workspaces vuelven`} a «En curso».` : "";
    if (!window.confirm(`¿Quitar la categoría «${anchor.name}»?${detail} No se borra ningún workspace.`)) return;
    useSidebarPrefsStore.getState().removeCategory(anchor.name);
    for (const workspace of members) saveField({ workspaceId: workspace.id, changes: { group: "En curso" } });
  };

  return createPortal(
    <div ref={menuRef} className="ctx-menu" role="menu" aria-label={`Categoría ${anchor.name}`}>
      <div className="ctx-title">{anchor.name}</div>
      <button type="button" role="menuitem" className="ctx-item" onClick={edit}>
        Editar…
      </button>
      <button type="button" role="menuitem" className="ctx-item is-danger" onClick={remove}>
        Quitar categoría
      </button>
    </div>,
    document.body,
  );
};
