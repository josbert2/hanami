import { type ReactNode, useEffect, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { CONTEXT_MENU_EDGE_PX } from "@/components/sidebar/sidebar-constants";

export interface SessionTabMenuItem {
  label: string;
  onSelect: () => void;
  isDisabled?: boolean;
  isDanger?: boolean;
  icon?: ReactNode;
  // A short note on the right ("Gasta menos"), or the keys of its shortcut, drawn as keys.
  hint?: string;
  keys?: string[];
}

interface SessionTabContextMenuProps {
  x: number;
  y: number;
  title: string;
  icon: ReactNode;
  subtitle?: string;
  isOpen: boolean;
  groups: SessionTabMenuItem[][];
  onClose: () => void;
}

// Right click on a tab (mockup manual-20261118-1213-menu-pestana, Variante 1): the tab on top with its project and
// whether it is the open one, then each action with its icon and its shortcut as keys. Kept inside the window, closed
// by Esc or a click outside. Arrow keys move between the items.
export const SessionTabContextMenu = ({ x, y, title, icon, subtitle, isOpen, groups, onClose }: SessionTabContextMenuProps) => {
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
      <div className="tabbar-ctx-head">
        {icon}
        <span className="tabbar-ctx-what">
          <b>{title}</b>
          {subtitle ? <span>{subtitle}</span> : null}
        </span>
        {isOpen ? (
          <span className="tabbar-ctx-pill">
            <i aria-hidden="true" />
            Abierta
          </span>
        ) : null}
      </div>
      {visible.map((group, groupIndex) => (
        <div key={groupIndex} role="group">
          <i className="ctx-sep" />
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
              {item.icon}
              <span className="tabbar-ctx-label">{item.label}</span>
              {item.keys ? (
                <span className="tabbar-ctx-keys">
                  {item.keys.map((key) => (
                    <kbd key={key}>{key}</kbd>
                  ))}
                </span>
              ) : item.hint ? (
                <span className="tabbar-ctx-hint">{item.hint}</span>
              ) : null}
            </button>
          ))}
        </div>
      ))}
    </div>,
    document.body,
  );
};
