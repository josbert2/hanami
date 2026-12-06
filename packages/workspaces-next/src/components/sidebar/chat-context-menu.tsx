import { useEffect, useRef } from "react";
import { PencilIcon, PinIcon, SnoozeIcon, TrashIcon } from "@/components/icons/session-icons";
import { useCurrentSessionId } from "@/hooks/use-current-workspace";
import { useSessionActions } from "./use-session-actions";

const MENU_WIDTH = 220;
const MENU_HEIGHT = 170;

export interface ChatMenuTarget {
  workspaceId: string;
  sessionId: string;
  isPinned: boolean;
  anchor: HTMLElement;
  x: number;
  y: number;
}

// Clic derecho en una fila de «Chats sueltos»: las mismas acciones que la fila de sesión (fijar, posponer, renombrar,
// borrar), con el menú de «Opciones de bots».
export const ChatContextMenu = ({ target, onClose }: { target: ChatMenuTarget; onClose: () => void }) => {
  const actions = useSessionActions(target.workspaceId, useCurrentSessionId());
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const closeOnOutside = (event: PointerEvent) => {
      if (!(event.target instanceof Node && menuRef.current?.contains(event.target))) onClose();
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("pointerdown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    window.addEventListener("blur", onClose);
    menuRef.current?.querySelector<HTMLElement>("button")?.focus();
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
      window.removeEventListener("blur", onClose);
    };
  }, [onClose]);
  const run = (action: () => void) => () => {
    onClose();
    action();
  };
  return (
    <div ref={menuRef} className="bots-menu chat-context-menu" role="menu" aria-label="Acciones del chat" style={{ left: Math.min(target.x, window.innerWidth - MENU_WIDTH - 8), top: Math.min(target.y, window.innerHeight - MENU_HEIGHT - 8), width: MENU_WIDTH }}>
      <button type="button" role="menuitem" className="bots-menu-item" onClick={run(() => actions.togglePin(target.sessionId))}>
        <PinIcon />
        <span>{target.isPinned ? "Desfijar" : "Fijar arriba"}</span>
      </button>
      <button type="button" role="menuitem" className="bots-menu-item" onClick={run(() => actions.snooze(target.sessionId, target.anchor))}>
        <SnoozeIcon />
        <span>Posponer</span>
      </button>
      <button type="button" role="menuitem" className="bots-menu-item" onClick={run(() => actions.rename(target.sessionId))}>
        <PencilIcon />
        <span>Renombrar</span>
      </button>
      <hr />
      <button type="button" role="menuitem" className="bots-menu-item is-danger" onClick={run(() => actions.remove(target.sessionId))}>
        <TrashIcon />
        <span>Borrar</span>
      </button>
    </div>
  );
};
