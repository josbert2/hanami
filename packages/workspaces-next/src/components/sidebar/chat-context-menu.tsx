import { useEffect, useRef } from "react";
import { CopyIcon, PencilIcon, PinIcon, SnoozeIcon, SparkleIcon, TrashIcon } from "@/components/icons/session-icons";
import { notify } from "@/components/notify/notify";
import { useCurrentSessionId } from "@/hooks/use-current-workspace";
import { FolderIcon, PlusIcon } from "./chat-folder";
import { useSessionActions } from "./use-session-actions";

const MENU_WIDTH = 240;
const MENU_HEIGHT = 240;
const ITEM_HEIGHT = 34;
const RULE_HEIGHT = 9;

// Focuses its first item, and closes on Esc, a click outside or leaving the window.
const useMenu = (onClose: () => void) => {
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
  return { menuRef, run };
};

const copyWorkspaceId = (workspaceId: string, workspaceName: string) =>
  navigator.clipboard.writeText(workspaceId).then(
    () => notify({ kind: "info", title: "ID del workspace copiado", body: `${workspaceName} · ${workspaceId}` }),
    () => notify({ kind: "error", title: "No se pudo copiar el ID", body: workspaceId }),
  );

export interface ChatMenuTarget {
  workspaceId: string;
  sessionId: string;
  isPinned: boolean;
  anchor: HTMLElement;
  x: number;
  y: number;
}

// Clic derecho en una fila de «Chats sueltos»: las mismas acciones que la fila de sesión (fijar, posponer, renombrar,
// ponerle nombre con IA, borrar), con el menú de «Opciones de bots». Con grupos, debajo: en uno, sacar solo este chat
// o todo su workspace; sacado solo, volver; y mover su workspace a otro grupo.
interface ChatContextMenuProps {
  target: ChatMenuTarget;
  groups: string[];
  // The group of the chat's workspace, and whether this chat was taken out of it alone.
  currentGroup?: string;
  isAlone: boolean;
  workspaceName: string;
  // Into that group; "" takes the workspace out.
  onMove: (group: string) => void;
  onLoose: (isLoose: boolean) => void;
  onClose: () => void;
}

export const ChatContextMenu = ({ target, groups, currentGroup, isAlone, workspaceName, onMove, onLoose, onClose }: ChatContextMenuProps) => {
  const otherGroups = groups.filter((group) => group !== currentGroup);
  const groupItems = otherGroups.length + (currentGroup ? (isAlone ? 1 : 2) : 0);
  const height = MENU_HEIGHT + (groupItems ? RULE_HEIGHT + ITEM_HEIGHT * groupItems : 0);
  const actions = useSessionActions(target.workspaceId, useCurrentSessionId());
  const { menuRef, run } = useMenu(onClose);
  return (
    <div ref={menuRef} className="bots-menu chat-context-menu" role="menu" aria-label="Acciones del chat" style={{ left: Math.min(target.x, window.innerWidth - MENU_WIDTH - 8), top: Math.max(8, Math.min(target.y, window.innerHeight - height - 8)), width: MENU_WIDTH }}>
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
      <button type="button" role="menuitem" className="bots-menu-item" onClick={run(() => actions.autoName(target.sessionId))}>
        <SparkleIcon />
        <span>Nombrar con IA</span>
      </button>
      <button
        type="button"
        role="menuitem"
        className="bots-menu-item"
        onClick={run(() => copyWorkspaceId(target.workspaceId, workspaceName))}
      >
        <CopyIcon />
        <span>Copiar ID del workspace</span>
      </button>
      {groupItems ? <hr /> : null}
      {currentGroup && isAlone ? (
        <button type="button" role="menuitem" className="bots-menu-item" onClick={run(() => onLoose(false))}>
          <FolderIcon />
          <span>Volver a {currentGroup}</span>
        </button>
      ) : null}
      {currentGroup && !isAlone ? (
        <>
          <button type="button" role="menuitem" className="bots-menu-item" onClick={run(() => onLoose(true))} title={`Los otros chats de ${workspaceName} siguen en ${currentGroup}`}>
            <FolderIcon />
            <span>Sacar solo este chat</span>
          </button>
          <button type="button" role="menuitem" className="bots-menu-item" onClick={run(() => onMove(""))} title={`Todos los chats de ${workspaceName} salen de ${currentGroup}`}>
            <FolderIcon />
            <span>Sacar {workspaceName} de {currentGroup}</span>
          </button>
        </>
      ) : null}
      {otherGroups.map((group) => (
        <button type="button" role="menuitem" key={group} className="bots-menu-item" onClick={run(() => onMove(group))}>
          <FolderIcon />
          <span>Mover a {group}</span>
        </button>
      ))}
      <hr />
      <button type="button" role="menuitem" className="bots-menu-item is-danger" onClick={run(() => actions.remove(target.sessionId))}>
        <TrashIcon />
        <span>Borrar</span>
      </button>
    </div>
  );
};

export interface WorkspaceMenuTarget {
  workspaceId: string;
  workspaceName: string;
  // "" when it is loose.
  group: string;
  x: number;
  y: number;
}

// Clic derecho en un workspace de un grupo que todavía no tiene chats: abrir el primero, copiar su ID, sacarlo del
// grupo o moverlo a otro.
interface WorkspaceContextMenuProps {
  target: WorkspaceMenuTarget;
  groups: string[];
  onNewChat: () => void;
  // Into that group; "" takes the workspace out.
  onMove: (group: string) => void;
  onClose: () => void;
}

export const WorkspaceContextMenu = ({ target, groups, onNewChat, onMove, onClose }: WorkspaceContextMenuProps) => {
  const { menuRef, run } = useMenu(onClose);
  const otherGroups = groups.filter((group) => group !== target.group);
  const height = ITEM_HEIGHT * (2 + (target.group ? 1 : 0) + otherGroups.length) + RULE_HEIGHT + 12;
  return (
    <div ref={menuRef} className="bots-menu chat-context-menu" role="menu" aria-label={`Acciones de ${target.workspaceName}`} style={{ left: Math.min(target.x, window.innerWidth - MENU_WIDTH - 8), top: Math.max(8, Math.min(target.y, window.innerHeight - height - 8)), width: MENU_WIDTH }}>
      <button type="button" role="menuitem" className="bots-menu-item" onClick={run(onNewChat)}>
        <PlusIcon />
        <span>Nuevo chat en {target.workspaceName}</span>
      </button>
      <button type="button" role="menuitem" className="bots-menu-item" onClick={run(() => copyWorkspaceId(target.workspaceId, target.workspaceName))}>
        <CopyIcon />
        <span>Copiar ID del workspace</span>
      </button>
      {target.group || otherGroups.length ? <hr /> : null}
      {target.group ? (
        <button type="button" role="menuitem" className="bots-menu-item" onClick={run(() => onMove(""))}>
          <FolderIcon />
          <span>Sacar de {target.group}</span>
        </button>
      ) : null}
      {otherGroups.map((group) => (
        <button type="button" role="menuitem" key={group} className="bots-menu-item" onClick={run(() => onMove(group))}>
          <FolderIcon />
          <span>Mover a {group}</span>
        </button>
      ))}
    </div>
  );
};
