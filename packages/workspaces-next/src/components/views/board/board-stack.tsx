import { memo } from "react";
import { relativeTime } from "@/utils/relative-time";
import { STACK_PREVIEW_END, STACK_PREVIEW_START } from "./board-constants";
import { CrossIcon } from "./board-icons";
import type { BoardCard, BoardStack, CardEffect } from "./board-types";
import { cardTime } from "./utils/card-time";

export type StackAction = { type: "toggle" } | { type: "remove"; item: BoardCard } | { type: "dissolve" } | { type: "delete" } | { type: "send" };

interface BoardStackProps {
  stack: BoardStack;
  members: BoardCard[];
  isOpen: boolean;
  effect: CardEffect | null;
  isStackTarget: boolean;
  onAction: (stack: BoardStack, members: BoardCard[], action: StackAction) => void;
}

const kindPlural = (card: BoardCard) => (card.kind === "pedido" ? "Pedidos" : card.kind === "issue" ? "Issues" : "Anotaciones");

// Pilas: cards dropped on each other become one stacked card with a count; it opens to show and take out each one,
// and goes to Claude as a single pedido. It can be split again or deleted with everything inside.
export const BoardStackCard = memo(({ stack, members, isOpen, effect, isStackTarget, onAction }: BoardStackProps) => {
  const newest = Math.max(...members.map(cardTime));
  const kinds = [...new Set(members.map(kindPlural))].join(" y ");
  const act = (action: StackAction) => onAction(stack, members, action);
  const classNames = ["board-card board-stack", isOpen && "is-open", effect, isStackTarget && "is-stack-target"].filter(Boolean).join(" ");
  return (
    <article className={classNames} data-board-kind="stack" data-board-id={stack.id} data-board-column="pending" draggable={false}>
      <div className="board-card-top">
        <span className="board-by">
          <span className="board-source" data-kind="stack">
            {`Pila · ${kinds}`}
          </span>
        </span>
        <span className="board-when">{relativeTime(newest || Date.now())}</span>
        <button type="button" className="board-delete" data-stack-delete="" aria-label="Borrar la pila y sus tarjetas" title="Borrar la pila" onClick={() => act({ type: "delete" })}>
          <CrossIcon sizePx={12} />
        </button>
      </div>
      <p className="board-card-title">
        {members.length > 1 ? `${members[0]?.title} ` : members[0]?.title}
        {members.length > 1 ? <span className="board-stack-more">{`+${members.length - 1}`}</span> : null}
      </p>
      {isOpen ? (
        <div className="board-stack-items">
          {members.map((card) => (
            <div key={`${card.kind}:${card.id}`} className="board-stack-item" data-stack-item-kind={card.kind} data-stack-item-id={card.id}>
              <i></i>
              <span>{card.title}</span>
              <button type="button" data-stack-remove="" title="Sacar de la pila" aria-label="Sacar de la pila" onClick={() => act({ type: "remove", item: card })}>
                <CrossIcon sizePx={11} />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <span className="board-meta">
          {`${members
            .slice(STACK_PREVIEW_START, STACK_PREVIEW_END)
            .map((card) => card.title)
            .join(" · ")}${members.length > STACK_PREVIEW_END ? " …" : ""}`}
        </span>
      )}
      <div className="board-actions">
        <span className="board-stack-count">{members.length}</span>
        <button type="button" className="board-action is-quiet" data-stack-toggle="" onClick={() => act({ type: "toggle" })}>
          {isOpen ? "Cerrar" : "Ver"}
        </button>
        <button type="button" className="board-action is-quiet" data-stack-dissolve="" onClick={() => act({ type: "dissolve" })}>
          Separar
        </button>
        <span className="spacer"></span>
        <button type="button" className="board-action" data-stack-send="" onClick={() => act({ type: "send" })}>
          Mandar la pila
        </button>
      </div>
    </article>
  );
});
