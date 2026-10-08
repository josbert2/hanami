import { useEffect, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { CONTEXT_MENU_EDGE_PX } from "@/components/sidebar/sidebar-constants";

export interface SessionTabMenuItem {
  label: string;
  onSelect: () => void;
  isDisabled?: boolean;
  isDanger?: boolean;
  hint?: string;
}

interface SessionTabContextMenuProps {
  x: number;
  y: number;
  title: string;
  groups: SessionTabMenuItem[][];
  onClose: () => void;
}

// Right click on a tab: the same menu look as the workspaces' one, kept inside the window, closed by Esc or a click
// outside. Arrow keys move between the items.
export const SessionTabContextMenu = ({ x, y, title, groups, onClose }: SessionTabContextMenuProps) => {
  const menuRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = menuRef.current;
    if (!element) return;
    element.style.left = `${Math.max(CONTEXT_MENU_EDGE_PX, Math.min(x, window.innerWidth - element.offsetWidth - CONTEXT_MENU_EDGE_PX))}px`;
    element.style.top = `${Math.max(CONTEXT_MENU_EDGE_PX, Math.min(y, window.innerHeight - element.offsetHeight - CONTEXT_MENU_EDGE_PX))}px`;
    element.querySelector<HTMLButtonElement>(".ctx-item:not(:disabled)")?.focus({ preventScroll: true });
  }, [x, y]);

  useEffect(() => {
    const closeOnOutside = (event: PointerEvent) => {
      if (!(event.target instanceof Node && menuRef.current?.contains(event.target))) onClose();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") return onClose();
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      event.preventDefault();
      const items = [...(menuRef.current?.querySelectorAll<HTMLButtonElement>(".ctx-item:not(:disabled)") ?? [])];
      const at = items.indexOf(document.activeElement as HTMLButtonElement);
      items[(at + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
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

  const visible = groups.filter((group) => group.length);
  return createPortal(
    <div ref={menuRef} className="ctx-menu tabbar-ctx" role="menu" aria-label={`Pestaña ${title}`}>
      <div className="ctx-title">{title}</div>
      {visible.map((group, groupIndex) => (
        <div key={groupIndex} role="group">
          {groupIndex ? <i className="ctx-sep" /> : null}
          {group.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              className={`ctx-item${item.isDanger ? " is-danger" : ""}`}
              disabled={item.isDisabled}
              onClick={() => {
                onClose();
                item.onSelect();
              }}
            >
              {item.label}
              {item.hint ? <kbd className="tabbar-ctx-kbd">{item.hint}</kbd> : null}
            </button>
          ))}
        </div>
      ))}
    </div>,
    document.body,
  );
};
