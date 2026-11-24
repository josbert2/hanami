import { memo } from "react";
import { AgentAvatarCanvas } from "./agent-avatar-canvas";
import { AssistantMessage } from "./assistant-message";
import type { SessionChecklists } from "./checklist/checklist-model";
import { KEEPER_AVATAR, KEEPER_AVATAR_PX } from "./thread-constants";
import type { Checkpoint, NoteItem, PedidoInItem, ThreadItem as ThreadItemData } from "./thread-types";
import { useEnterClass } from "./use-enter-class";
import { UsageLimitRow } from "./usage-limit/usage-limit-row";
import { UserMessage } from "./user-message";

const ResultNote = memo(({ item }: { item: NoteItem }) => {
  const { enterClass, onAnimationEnd } = useEnterClass(item.id);
  if (item.limit) return <UsageLimitRow limit={item.limit} />;
  return <div className={`result-note${item.isError ? " error" : ""}${enterClass}`} onAnimationEnd={onAnimationEnd}>{item.text}</div>;
});

// A pedido that reached Claude from the board in the middle of its work: a divider with the pedido in the middle.
const PedidoIn = memo(({ item, onOpenBoard }: { item: PedidoInItem; onOpenBoard?: () => void }) => {
  const { enterClass, onAnimationEnd } = useEnterClass(item.id);
  return (
    <div className={`board-in${enterClass}`} onAnimationEnd={onAnimationEnd}>
      <button type="button" className="board-in-mid" data-board-in="" title="Abrir el tablero" onClick={onOpenBoard}>
        <AgentAvatarCanvas avatar={KEEPER_AVATAR} sizePx={KEEPER_AVATAR_PX} />
        <span className="board-in-label">Pedido del tablero{item.number ? ` #${item.number}` : ""} ·</span>
        <b className="board-in-title">{item.title}</b>
        <span className="board-in-mode">{item.mode === "queue" ? "de la cola" : "ahora"}</span>
      </button>
    </div>
  );
});

export interface ThreadItemContext {
  workspaceColor: string | undefined;
  imageBase: string | null;
  sentImages: Record<string, string[]>;
  checkpointFor: (text: string) => Checkpoint | null;
  expandedMessages: Record<string, boolean>;
  onToggleMessage: (itemId: string, isOpen: boolean) => void;
  onRewind?: (checkpointId: string, itemId: string, text: string) => void;
  onFork?: (itemId: string, text: string) => void;
  onOpenBoard?: () => void;
  /** The session's checklists (answers' task lists and phases, TodoWrite) with your marks applied. */
  checklists?: SessionChecklists;
  sessionId?: string | null;
}

export const ThreadItem = memo(({ item, context }: { item: ThreadItemData; context: ThreadItemContext }) => {
  if (item.kind === "text" && item.role === "user") {
    return (
      <UserMessage
        item={item}
        sentImages={context.sentImages[item.id]}
        imageBase={context.imageBase}
        checkpoint={context.checkpointFor(item.text)}
        isOpen={context.expandedMessages[item.id] ?? false}
        onToggleOpen={context.onToggleMessage}
        onRewind={context.onRewind}
        onFork={context.onFork}
        onOpenBoard={context.onOpenBoard}
      />
    );
  }
  if (item.kind === "text") return <AssistantMessage item={item} workspaceColor={context.workspaceColor} checklists={context.checklists} sessionId={context.sessionId} />;
  if (item.kind === "pedido-in") return <PedidoIn item={item} onOpenBoard={context.onOpenBoard} />;
  if (item.kind === "note") return <ResultNote item={item} />;
  return null;
});
