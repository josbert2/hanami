import { type KeyboardEvent, useEffect, useLayoutEffect, useRef } from "react";
import type { Workspace } from "@/api/types";
import { SessionTabIcon, SessionTabState, TabCheckIcon } from "./session-tab-parts";
import { MAX_SESSION_TABS } from "./thread-constants";
import { SESSION_TAB_STATUS_LABEL, type SessionTabStatus } from "./use-session-tab-statuses";

const MENU_GAP_PX = 8;
const MENU_EDGE_PX = 8;

export interface SessionTabsMenuItem {
  key: string;
  title: string;
  workspace: Workspace | undefined;
  status: SessionTabStatus;
  isActive: boolean;
  isHidden: boolean;
}

interface SessionTabsMenuProps {
  anchor: HTMLElement;
  items: SessionTabsMenuItem[];
  onPick: (key: string) => void;
  onClose: (restoreFocus: boolean) => void;
}

// "más · N": every open tab, the ones off screen tagged, the current one checked.
export const SessionTabsMenu = ({ anchor, items, onPick, onClose }: SessionTabsMenuProps) => {
  const menuRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const menu = menuRef.current;
    if (!menu) return;
    const rect = anchor.getBoundingClientRect();
    const width = menu.offsetWidth;
    menu.style.left = `${Math.max(MENU_EDGE_PX, Math.min(rect.right - width, window.innerWidth - width - MENU_EDGE_PX))}px`;
    menu.style.top = `${rect.bottom + MENU_GAP_PX}px`;
    (menu.querySelector<HTMLElement>('[aria-checked="true"]') ?? menu.querySelector<HTMLElement>(".tabbar-menu-item"))?.focus();
  }, [anchor]);

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !menuRef.current?.contains(event.target) && !anchor.contains(event.target)) onClose(false);
    };
    const onResize = () => onClose(false);
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("resize", onResize);
    };
  }, [anchor, onClose]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const buttons = [...(menuRef.current?.querySelectorAll<HTMLElement>(".tabbar-menu-item") ?? [])];
    const at = buttons.findIndex((button) => button === document.activeElement);
    if (event.key === "ArrowDown") {
      event.preventDefault();
      buttons[(at + 1) % buttons.length]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      buttons[(at - 1 + buttons.length) % buttons.length]?.focus();
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onClose(true);
    } else if (event.key === "Tab") onClose(false);
  };

  return (
    <div className="tabbar-menu" role="menu" aria-label="Todas las pestañas" ref={menuRef} onKeyDown={onKeyDown}>
      <div className="tabbar-menu-head">
        <span>
          <b>{items.length}</b> {items.length === 1 ? "pestaña abierta" : "pestañas abiertas"}
        </span>
        <span>máx. {MAX_SESSION_TABS}</span>
      </div>
      {items.map((item) => {
        const label = SESSION_TAB_STATUS_LABEL[item.status];
        return (
          <button type="button" key={item.key} className="tabbar-menu-item" role="menuitemradio" aria-checked={item.isActive} onClick={() => onPick(item.key)}>
            <SessionTabIcon workspace={item.workspace} isLarge />
            <span className="tabbar-menu-meta">
              <b>{item.title}</b>
              <small>
                {item.workspace?.name}
                {label ? ` · ${label}` : ""}
              </small>
            </span>
            {item.isHidden ? <span className="tabbar-menu-tag">fuera de vista</span> : null}
            <SessionTabState status={item.status} />
            {item.isActive ? (
              <span className="tabbar-menu-check">
                <TabCheckIcon />
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
};
