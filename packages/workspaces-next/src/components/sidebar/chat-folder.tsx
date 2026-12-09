import { type DragEvent, type MouseEvent, type ReactNode, useEffect, useRef, useState } from "react";
import type { Workspace } from "@/api/types";
import { useFavicon } from "@/hooks/use-favicon";
import { useChatGroupsStore } from "./chat-groups-store";

// Variante 1 of manual-20261209-1130: in «Chats» a group of workspaces (their `chatGroup`) is a folder that folds;
// its workspaces' chats go inside. Drag a chat onto a folder to move its workspace there, or onto the loose list to
// take it out.
export const CHAT_DRAG_TYPE = "application/x-lens-chat-workspace";
// dragover can't read the data, so the chat being dragged is kept here too (a chat dropped on a chat of another
// workspace makes a group of both).
let draggedWorkspaceId = "";
let draggedSessionId = "";
export const startChatDrag = (event: DragEvent<HTMLElement>, workspaceId: string, sessionId: string) => {
  event.dataTransfer.setData(CHAT_DRAG_TYPE, workspaceId);
  event.dataTransfer.effectAllowed = "move";
  draggedWorkspaceId = workspaceId;
  draggedSessionId = sessionId;
  // The row you lifted stays as a faded gap while you drag it.
  const row = event.currentTarget;
  requestAnimationFrame(() => row.classList.add("is-dragging"));
  document.addEventListener(
    "dragend",
    () => {
      draggedWorkspaceId = "";
      draggedSessionId = "";
      row.classList.remove("is-dragging");
    },
    { once: true },
  );
};

// The group a new folder of two workspaces suggests: the word their names start with («Hanami UI» + «hanami-web»
// → «Hanami»), or «Nuevo grupo».
export const suggestGroupName = (names: string[]) => {
  const firsts = names.map((name) => name.trim().split(/[\s\-_.·]+/)[0] ?? "");
  const first = firsts[0] ?? "";
  return first && firsts.every((word) => word.toLowerCase() === first.toLowerCase()) ? first.charAt(0).toUpperCase() + first.slice(1) : "Nuevo grupo";
};

// How long a dragged chat rests on another before the folder of both opens: passing over doesn't open it.
const MERGE_DELAY_MS = 260;

// A loose chat as a drop target: rest a chat of another workspace on it and a «new group» folder opens around it;
// let go and the group holds both workspaces.
export const MergeSlot = ({ workspace, workspaces, onMerge, children }: { workspace: Workspace; workspaces: Workspace[]; onMerge: (draggedId: string, draggedSession: string) => void; children: ReactNode }) => {
  const [armedWith, setArmedWith] = useState("");
  const timer = useRef(0);
  const reset = () => {
    window.clearTimeout(timer.current);
    timer.current = 0;
    setArmedWith("");
  };
  useEffect(() => {
    if (!armedWith) return;
    document.addEventListener("dragend", reset);
    return () => document.removeEventListener("dragend", reset);
  }, [armedWith]);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const dragged = armedWith ? workspaces.find((candidate) => candidate.id === armedWith) : undefined;
  const isForeign = () => Boolean(draggedWorkspaceId) && draggedWorkspaceId !== workspace.id;
  return (
    <div
      className={`chat-merge${dragged ? " is-armed" : ""}`}
      onDragOver={(event) => {
        if (!isForeign()) return;
        if (!armedWith && !timer.current) {
          const id = draggedWorkspaceId;
          timer.current = window.setTimeout(() => {
            timer.current = 0;
            setArmedWith(id);
          }, MERGE_DELAY_MS);
        }
        if (!armedWith) return;
        event.preventDefault();
        event.stopPropagation();
        event.dataTransfer.dropEffect = "move";
      }}
      onDragLeave={(event) => {
        if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) reset();
      }}
      onDrop={(event) => {
        if (!armedWith) return;
        event.preventDefault();
        event.stopPropagation();
        const id = armedWith;
        const sessionId = draggedSessionId;
        reset();
        onMerge(id, sessionId);
      }}
    >
      <div className="chat-merge-head" aria-hidden={!dragged}>
        <div>
          <FolderAddIcon />
          <span>{dragged ? `Suelta para crear «${suggestGroupName([workspace.name, dragged.name])}»` : ""}</span>
          <span className="chat-folder-members">
            <MemberIcon workspace={workspace} />
            {dragged ? <MemberIcon workspace={dragged} /> : null}
          </span>
        </div>
      </div>
      <div className="chat-merge-row">{children}</div>
    </div>
  );
};

// Where a dragged chat can land: lit while the pointer is over it, the workspace's id on drop.
// accepts: whether the chat being dragged can land here (the loose list only takes chats that are in a group).
export const useChatDrop = (onDrop: (workspaceId: string, sessionId: string) => void, accepts: (workspaceId: string, sessionId: string) => boolean = () => true) => {
  const [isOver, setIsOver] = useState(false);
  return {
    isOver,
    handlers: {
      onDragOver: (event: DragEvent<HTMLElement>) => {
        if (!event.dataTransfer.types.includes(CHAT_DRAG_TYPE) || !accepts(draggedWorkspaceId, draggedSessionId)) return;
        event.preventDefault();
        event.stopPropagation();
        event.dataTransfer.dropEffect = "move";
        setIsOver(true);
      },
      onDragLeave: (event: DragEvent<HTMLElement>) => {
        if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) setIsOver(false);
      },
      onDrop: (event: DragEvent<HTMLElement>) => {
        const workspaceId = event.dataTransfer.getData(CHAT_DRAG_TYPE);
        const sessionId = draggedSessionId;
        setIsOver(false);
        if (!workspaceId) return;
        event.preventDefault();
        event.stopPropagation();
        onDrop(workspaceId, sessionId);
      },
    },
  };
};

// Iconsax folder-2 / folder-add, linear.
const FOLDER_PATH = "M22 11v6c0 4-1 5-5 5H7c-4 0-5-1-5-5V7c0-4 1-5 5-5h1.5c1.5 0 1.83.44 2.4 1.2l1.5 2c.38.5.6.8 1.6.8h3c4 0 5 1 5 5Z";
export const FolderIcon = () => (
  <svg className="chat-folder-icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d={FOLDER_PATH} />
    <path d="M8 2h9c2 0 3 1 3 3v1.38" />
  </svg>
);
const FolderAddIcon = () => (
  <svg className="chat-folder-icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12.06 16.5v-5M14.5 14h-5" />
    <path d={FOLDER_PATH} />
  </svg>
);
export const PlusIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M6 12h12M12 18V6" />
  </svg>
);

// La chispa de Claude: quien responde en todas las sesiones.
export const ClaudeSpark = () => (
  <svg className="chat-row-icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 2.5v6M12 15.5v6M2.5 12h6M15.5 12h6M5.3 5.3l4.2 4.2M14.5 14.5l4.2 4.2M18.7 5.3l-4.2 4.2M9.5 14.5l-4.2 4.2" />
  </svg>
);

// A workspace's row in its folder: its favicon, or Claude's spark like a chat row without one.
const WorkspaceIcon = ({ workspace }: { workspace: Workspace }) => {
  const favicon = useFavicon(workspace.id);
  return favicon && workspace.icon !== "letter" ? <img className="chat-row-favicon" src={favicon} alt="" /> : <ClaudeSpark />;
};

// The small stacked icon (folder header, «Nuevo chat en…»): the favicon too, or the spark when there is none.
const MemberIcon = ({ workspace }: { workspace: Workspace }) => {
  const favicon = useFavicon(workspace.id);
  return favicon && workspace.icon !== "letter" ? <img src={favicon} alt="" /> : <ClaudeSpark />;
};

// A workspace with no chat yet (in a group, or just made and loose): a click opens its first chat.
export const EmptyWorkspaceRow = ({ workspace, onNewChat, onMenu }: { workspace: Workspace; onNewChat: (workspaceId: string) => void; onMenu: (workspace: Workspace, event: MouseEvent) => void }) => (
  <button
    type="button"
    className="chat-row chat-folder-ws"
    data-tip={workspace.displayPath || workspace.path}
    onClick={() => onNewChat(workspace.id)}
    onContextMenu={(event) => {
      event.preventDefault();
      onMenu(workspace, event);
    }}
  >
    <WorkspaceIcon workspace={workspace} />
    <span className="chat-row-title">{workspace.name}</span>
    <span className="chat-row-when">sin chats</span>
  </button>
);

interface ChatFolderProps {
  name: string;
  // The members that have chats in the folder; the rest get a row to start one.
  busyIds: string[];
  // A chat dropped on the folder: its workspace joins, and the chat too if it had been taken out alone.
  onDropChat: (workspaceId: string, sessionId: string) => void;
  onRename: (name: string) => void;
  // Its workspaces leave the group; the folder goes away.
  onRemove: () => void;
  // Just made by dropping a chat on another: it pops in with its name field open.
  isNew?: boolean;
  members: Workspace[];
  count: number;
  hasLive: boolean;
  onNewChat: (workspaceId: string) => void;
  // Right click on a member with no chats yet.
  onWorkspaceMenu: (workspace: Workspace, event: MouseEvent) => void;
  children: ReactNode;
}

// A menu under the folder's head that closes on Esc or a click outside.
const usePopover = () => {
  const [open, setOpen] = useState<"pick" | "options" | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !(event.target instanceof Node && ref.current?.contains(event.target))) setOpen(null);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);
  return { open, setOpen, ref };
};

export const ChatFolder = ({ name, busyIds, isNew = false, members, count, hasLive, onNewChat, onWorkspaceMenu, onDropChat, onRename, onRemove, children }: ChatFolderProps) => {
  const isOpen = !useChatGroupsStore((store) => store.collapsed.includes(name));
  const drop = useChatDrop(onDropChat);
  const popover = usePopover();
  const [isRenaming, setIsRenaming] = useState(isNew);
  // One workspace: the + opens a chat there; several: it asks in which.
  const newChat = () => (members.length === 1 && members[0] ? onNewChat(members[0].id) : popover.setOpen(popover.open === "pick" ? null : "pick"));
  const choose = (action: () => void) => () => {
    popover.setOpen(null);
    action();
  };
  return (
    <div className={`chat-folder${isOpen ? " is-open" : ""}${drop.isOver ? " is-drop" : ""}${isNew ? " is-born" : ""}`} {...drop.handlers}>
      <div className="chat-folder-head" ref={popover.ref}>
        {isRenaming ? (
          <FolderNameInput
            initial={name}
            onSave={(next) => {
              onRename(next);
              setIsRenaming(false);
            }}
            onCancel={() => setIsRenaming(false)}
          />
        ) : (
          <button
            type="button"
            className="chat-folder-toggle"
            aria-expanded={isOpen}
            onClick={() => useChatGroupsStore.getState().toggle(name)}
            onContextMenu={(event) => {
              event.preventDefault();
              popover.setOpen("options");
            }}
          >
            <svg className="chat-folder-chevron" viewBox="0 0 24 24" aria-hidden="true">
              <path d="m19.92 8.95-6.52 6.52c-.77.77-2.03.77-2.8 0L4.08 8.95" />
            </svg>
            <FolderIcon />
            <span className="chat-folder-name">{name}</span>
            {!isOpen && hasLive ? <i className="chat-folder-live" aria-label="Trabajando" /> : null}
            <span className="chat-folder-members" aria-hidden="true">
              {members.slice(0, 3).map((workspace) => (
                <MemberIcon key={workspace.id} workspace={workspace} />
              ))}
            </span>
            <em>{count}</em>
          </button>
        )}
        {members.length && !isRenaming ? (
          <div className="chat-folder-new">
            <button type="button" aria-label={`Nuevo chat en ${name}`} data-tip="Nuevo chat aquí" aria-expanded={members.length > 1 ? popover.open === "pick" : undefined} onClick={newChat}>
              <PlusIcon />
            </button>
          </div>
        ) : null}
        {popover.open === "pick" ? (
          <div className="bots-menu chat-folder-pick" role="menu">
            {members.map((workspace) => (
              <button type="button" role="menuitem" key={workspace.id} className="bots-menu-item" onClick={choose(() => onNewChat(workspace.id))}>
                <span className="chat-folder-members">
                  <MemberIcon workspace={workspace} />
                </span>
                <span>Nuevo chat en {workspace.name}</span>
              </button>
            ))}
          </div>
        ) : null}
        {popover.open === "options" ? (
          <div className="bots-menu chat-folder-pick" role="menu">
            <button type="button" role="menuitem" className="bots-menu-item" onClick={choose(() => setIsRenaming(true))}>
              <span>Renombrar grupo</span>
            </button>
            <button type="button" role="menuitem" className="bots-menu-item is-danger" onClick={choose(onRemove)}>
              <span>Quitar grupo (sus chats vuelven sueltos)</span>
            </button>
          </div>
        ) : null}
      </div>
      {/* Always mounted so it folds with an animation; folded, it is neither focused nor read. */}
      <div className="chat-folder-body" inert={!isOpen}>
        <div className="chat-folder-rows">
          {children}
          {/* Its workspaces with no chat yet (sub-workspaces just made) still show, to open their first chat. */}
          {members
            .filter((workspace) => !busyIds.includes(workspace.id))
            .map((workspace) => (
              <EmptyWorkspaceRow key={workspace.id} workspace={workspace} onNewChat={onNewChat} onMenu={onWorkspaceMenu} />
            ))}
        </div>
      </div>
    </div>
  );
};

const FolderNameInput = ({ initial = "", onSave, onCancel }: { initial?: string; onSave: (name: string) => void; onCancel: () => void }) => {
  const [name, setName] = useState(initial);
  const save = () => (name.trim() && name.trim() !== initial ? onSave(name.trim()) : onCancel());
  return (
    <span className="chat-folder-toggle">
      <FolderIcon />
      <input
        // eslint-disable-next-line jsx-a11y/no-autofocus
        autoFocus
        className="chat-folder-input"
        value={name}
        placeholder="Nombre del grupo"
        aria-label="Nombre del grupo"
        onFocus={(event) => event.currentTarget.select()}
        onChange={(event) => setName(event.target.value)}
        onBlur={save}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === "Enter") save();
          if (event.key === "Escape") onCancel();
        }}
      />
    </span>
  );
};
