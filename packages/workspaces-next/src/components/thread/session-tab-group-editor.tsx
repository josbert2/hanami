import { type CSSProperties, useEffect, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { CONTEXT_MENU_EDGE_PX } from "@/components/sidebar/sidebar-constants";
import { GroupIconPicker } from "./session-tab-group-icons";
import { GroupCloseIcon, GroupTabIcon, UngroupIcon } from "./session-tab-menu-icons";
import { groupColorValue, TAB_GROUP_COLORS, type TabGroup, useSessionTabsStore } from "./session-tabs-store";

interface SessionTabGroupEditorProps {
  group: TabGroup;
  x: number;
  y: number;
  tabCount: number;
  onNewTab: () => void;
  onCloseGroup: () => void;
  onClose: () => void;
}

// Click on a group's chip with the right button (or right after making it), like Chrome's: its name, its color, whether
// the chip shows the workspace's icon, and what to do with the whole group. Each change is saved as you make it.
export const SessionTabGroupEditor = ({ group, x, y, tabCount, onNewTab, onCloseGroup, onClose }: SessionTabGroupEditorProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const { updateGroup, ungroup } = useSessionTabsStore.getState();

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    element.style.left = `${Math.max(CONTEXT_MENU_EDGE_PX, Math.min(x, window.innerWidth - element.offsetWidth - CONTEXT_MENU_EDGE_PX))}px`;
    element.style.top = `${Math.max(CONTEXT_MENU_EDGE_PX, Math.min(y, window.innerHeight - element.offsetHeight - CONTEXT_MENU_EDGE_PX))}px`;
  }, [x, y]);

  useEffect(() => {
    const closeOnOutside = (event: PointerEvent) => {
      if (!(event.target instanceof Node && ref.current?.contains(event.target))) onClose();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" || (event.key === "Enter" && event.target instanceof HTMLInputElement && event.target.classList.contains("tabbar-group-name") && !event.target.classList.contains("tabbar-group-icon-search"))) onClose();
    };
    document.addEventListener("pointerdown", closeOnOutside);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("blur", onClose);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("blur", onClose);
    };
  }, [onClose]);

  const act = (run: () => void) => () => {
    onClose();
    run();
  };

  return createPortal(
    <div ref={ref} className="ctx-menu tabbar-ctx tabbar-group-editor" role="dialog" aria-label="Grupo de pestañas">
      <input
        className="tabbar-group-name"
        defaultValue={group.name}
        placeholder="Ponle un nombre a este grupo"
        aria-label="Nombre del grupo"
        autoFocus
        onChange={(event) => updateGroup(group.id, { name: event.currentTarget.value })}
      />
      <div className="tabbar-group-colors" role="radiogroup" aria-label="Color del grupo">
        {TAB_GROUP_COLORS.map((color) => (
          <button
            key={color.id}
            type="button"
            role="radio"
            aria-checked={group.color === color.id}
            aria-label={color.label}
            title={color.label}
            className="tabbar-group-swatch"
            style={{ "--group": color.value } as CSSProperties}
            onClick={() => updateGroup(group.id, { color: color.id })}
          />
        ))}
      </div>
      <GroupIconPicker value={group.icon} color={groupColorValue(group.color)} onPick={(icon) => updateGroup(group.id, { icon, useFavicon: icon ? false : group.useFavicon })} />
      <label className="tabbar-group-toggle">
        <span>Usar el ícono del workspace</span>
        <input type="checkbox" role="switch" checked={group.useFavicon} onChange={(event) => updateGroup(group.id, { useFavicon: event.currentTarget.checked })} />
      </label>
      <i className="ctx-sep" />
      <button type="button" className="ctx-item" onClick={act(onNewTab)}>
        <GroupTabIcon />
        <span className="tabbar-ctx-label">Nueva pestaña en el grupo</span>
      </button>
      <button type="button" className="ctx-item" onClick={act(() => ungroup(group.id))}>
        <UngroupIcon />
        <span className="tabbar-ctx-label">Desagrupar</span>
      </button>
      <i className="ctx-sep" />
      <button type="button" className="ctx-item is-danger" onClick={act(onCloseGroup)}>
        <GroupCloseIcon />
        <span className="tabbar-ctx-label">Cerrar grupo</span>
        <span className="tabbar-ctx-hint">{tabCount === 1 ? "1 pestaña" : `${tabCount} pestañas`}</span>
      </button>
    </div>,
    document.body,
  );
};
