import type { DragEvent } from "react";
import { type CardAction, BoardCardView } from "./board-card";
import { BOARD_EMPTY_TEXT } from "./board-constants";
import { type StackAction, BoardStackCard } from "./board-stack";
import type { BoardCard, BoardColumn, BoardColumnId, BoardStack, BoardSwitches, CardEffect } from "./board-types";
import { cardKey } from "./utils/card-key";
import { type PendingEntry, pendingEntries } from "./utils/group-stacks";

interface BoardColumnProps {
  column: BoardColumn;
  cards: BoardCard[];
  stacks: BoardStack[];
  openStackIds: string[];
  switches: BoardSwitches;
  isWorkspaceWorking: boolean;
  effects: Record<string, CardEffect>;
  isOver: boolean;
  draggingKey: string | null;
  stackTargetKey: string | null;
  onCardAction: (card: BoardCard, column: BoardColumnId, action: CardAction) => void;
  onStackAction: (stack: BoardStack, members: BoardCard[], action: StackAction) => void;
  onCardDragStart: (event: DragEvent, card: BoardCard, column: BoardColumnId) => void;
}

// Each empty column keeps its shape: a faded card where the next one will land.
const BoardEmpty = ({ columnId }: { columnId: BoardColumnId }) => (
  <div className="board-empty">
    <div className="board-ghost">
      <i></i>
      <i></i>
    </div>
    <span>{BOARD_EMPTY_TEXT[columnId]}</span>
  </div>
);

export const BoardColumnView = ({ column, cards, stacks, openStackIds, switches, isWorkspaceWorking, effects, isOver, draggingKey, stackTargetKey, onCardAction, onStackAction, onCardDragStart }: BoardColumnProps) => {
  const entries: PendingEntry[] = column.id === "pending" ? pendingEntries(cards, stacks) : cards.map((card) => ({ type: "card", card, at: 0 }));
  return (
    <section className={`board-column${isOver ? " is-over" : ""}`} data-board-drop={column.id} data-column={column.id}>
      <header>
        <span className="board-dot" data-column={column.id}></span>
        <strong>{column.label}</strong>
        <span className="board-count">{cards.length}</span>
      </header>
      <p className="board-hint">{column.hint}</p>
      <div className="board-cards">
        {entries.length ? (
          entries.map((entry) => {
            if (entry.type === "stack") {
              const key = `stack:${entry.stack.id}`;
              return (
                <BoardStackCard
                  key={key}
                  stack={entry.stack}
                  members={entry.members}
                  isOpen={openStackIds.includes(entry.stack.id)}
                  effect={effects[key] ?? null}
                  isStackTarget={stackTargetKey === key}
                  onAction={onStackAction}
                />
              );
            }
            const key = cardKey(entry.card);
            return (
              <BoardCardView
                key={key}
                card={entry.card}
                column={column.id}
                switches={switches}
                isWorkspaceWorking={isWorkspaceWorking}
                effect={effects[key] ?? null}
                isDragging={draggingKey === key}
                isStackTarget={stackTargetKey === key}
                onAction={onCardAction}
                onDragStart={onCardDragStart}
              />
            );
          })
        ) : (
          <BoardEmpty columnId={column.id} />
        )}
      </div>
    </section>
  );
};
