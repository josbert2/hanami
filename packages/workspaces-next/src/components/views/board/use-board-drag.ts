import { type DragEvent, useCallback, useRef, useState } from "react";
import { BOARD_MOVES } from "./board-constants";
import type { BoardCard, BoardColumnId } from "./board-types";

export interface DraggedCard {
  kind: string;
  id: string;
  column: BoardColumnId;
}

export interface StackTarget {
  kind: string;
  id: string;
}

interface BoardDragHandlers {
  onMove: (dragged: DraggedCard, to: BoardColumnId) => void;
  onStack: (dragged: DraggedCard, target: StackTarget) => void;
}

const isColumnId = (value: string | undefined): value is BoardColumnId => value === "pending" || value === "working" || value === "review" || value === "done";

const cardElementOf = (event: DragEvent) => (event.target instanceof Element ? event.target.closest<HTMLElement>(".board-card") : null);
const columnElementOf = (event: DragEvent) => (event.target instanceof Element ? event.target.closest<HTMLElement>("[data-board-drop]") : null);

// Cards drag between columns; a pending card dropped on another pending card (or a stack) stacks them.
export const useBoardDrag = ({ onMove, onStack }: BoardDragHandlers) => {
  const draggedRef = useRef<DraggedCard | null>(null);
  const [draggingKey, setDraggingKey] = useState<string | null>(null);
  const [overColumn, setOverColumn] = useState<BoardColumnId | null>(null);
  const [stackTargetKey, setStackTargetKey] = useState<string | null>(null);

  const stackTargetOf = (event: DragEvent): StackTarget | null => {
    const dragged = draggedRef.current;
    const target = cardElementOf(event);
    if (!dragged || !target || target.dataset.boardColumn !== "pending" || dragged.column !== "pending") return null;
    const kind = target.dataset.boardKind ?? "";
    const id = target.dataset.boardId ?? "";
    if (kind === dragged.kind && id === dragged.id) return null;
    return { kind, id };
  };

  const onCardDragStart = useCallback((event: DragEvent, card: BoardCard, column: BoardColumnId) => {
    event.dataTransfer.setData("text/plain", `${card.kind}:${card.id}`);
    event.dataTransfer.effectAllowed = "move";
    draggedRef.current = { kind: card.kind, id: card.id, column };
    setDraggingKey(`${card.kind}:${card.id}`);
  }, []);

  const onDragEnd = () => {
    draggedRef.current = null;
    setDraggingKey(null);
    setStackTargetKey(null);
  };

  const onDragOver = (event: DragEvent) => {
    const dragged = draggedRef.current;
    const stackTarget = stackTargetOf(event);
    setStackTargetKey(stackTarget ? `${stackTarget.kind}:${stackTarget.id}` : null);
    if (stackTarget) return event.preventDefault();
    const column = columnElementOf(event)?.dataset.boardDrop;
    if (!dragged || !isColumnId(column)) return;
    if (dragged.kind !== "pedido" && !BOARD_MOVES.has(`${dragged.kind}:${column}`)) return;
    event.preventDefault();
    setOverColumn(column);
  };

  const onDragLeave = (event: DragEvent) => {
    if (columnElementOf(event)) setOverColumn(null);
  };

  const onDrop = (event: DragEvent) => {
    const dragged = draggedRef.current;
    const stackTarget = stackTargetOf(event);
    if (dragged && stackTarget) {
      event.preventDefault();
      setStackTargetKey(null);
      onStack(dragged, stackTarget);
      return;
    }
    const column = columnElementOf(event)?.dataset.boardDrop;
    if (!dragged || !isColumnId(column)) return;
    event.preventDefault();
    setOverColumn(null);
    onMove(dragged, column);
  };

  return { draggingKey, overColumn, stackTargetKey, onCardDragStart, containerHandlers: { onDragOver, onDragLeave, onDrop, onDragEnd } };
};
