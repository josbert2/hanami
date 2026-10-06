import { type DragEvent, memo } from "react";
import { PixelLoader } from "@/components/loaders";
import { relativeTime } from "@/utils/relative-time";
import { KeeperAvatar } from "./board-avatar";
import { KEEPER, KEEPER_CARD_AVATAR_PX } from "./board-constants";
import { CrossIcon } from "./board-icons";
import type { BoardCard, BoardColumnId, BoardSwitches, CardEffect, PedidoDelivery, PedidoState } from "./board-types";
import { pedidoDelivery } from "./utils/pedido-delivery";

export type CardAction =
  | { type: "send" }
  | { type: "deliver"; delivery: PedidoDelivery }
  | { type: "state"; state: PedidoState }
  | { type: "ship" }
  | { type: "open" }
  | { type: "delete-pedido" }
  | { type: "delete-card" }
  | { type: "move"; to: BoardColumnId };

interface BoardCardProps {
  card: BoardCard;
  column: BoardColumnId;
  switches: BoardSwitches;
  isWorkspaceWorking: boolean;
  effect: CardEffect | null;
  isDragging: boolean;
  isStackTarget: boolean;
  onAction: (card: BoardCard, column: BoardColumnId, action: CardAction) => void;
  onDragStart: (event: DragEvent, card: BoardCard, column: BoardColumnId) => void;
}

const CardBy = ({ card }: { card: BoardCard }) => {
  if (card.kind !== "pedido")
    return (
      <span className="board-by">
        <span className="board-source" data-kind={card.kind}>
          {card.kind === "issue" ? "Issue" : "Anotación"}
        </span>
      </span>
    );
  if (card.source === "claude")
    return (
      <span className="board-by" title={KEEPER.name}>
        <KeeperAvatar sizePx={KEEPER_CARD_AVATAR_PX} />
        <span>Lo anotó Claude</span>
      </span>
    );
  return (
    <span className="board-by">
      <span className="board-you">Tú</span>
      <span>Lo anotaste tú</span>
    </span>
  );
};

// While Claude works: "Poner en cola" (after the current one) or "Ahora" (next step). Idle: "Mandar a Claude".
const PendingPedidoActions = ({ card, switches, isWorkspaceWorking, act }: { card: BoardCard; switches: BoardSwitches; isWorkspaceWorking: boolean; act: (action: CardAction) => void }) => {
  const sendButton = (
    <button type="button" className="board-action" data-pedido-send="" onClick={() => act({ type: "send" })}>
      Mandar a Claude
    </button>
  );
  if (card.source !== "tu" || !isWorkspaceWorking) return sendButton;
  if (card.deliveredTo?.length) return null;
  const deliverButton = (delivery: PedidoDelivery, label: string, isQuiet = true) => (
    <button type="button" className={`board-action${isQuiet ? " is-quiet" : ""}`} data-pedido-deliver={delivery} onClick={() => act({ type: "deliver", delivery })}>
      {label}
    </button>
  );
  const mode = pedidoDelivery(card, switches);
  if (mode === "queue")
    return (
      <>
        {deliverButton("now", "Ahora")}
        {deliverButton("hold", "Sacar de la cola")}
      </>
    );
  if (mode === "now") return deliverButton("queue", "Mejor en cola");
  return (
    <>
      {deliverButton("now", "Ahora")}
      {deliverButton("queue", "Poner en cola", false)}
    </>
  );
};

const CardActions = ({ card, column, switches, isWorkspaceWorking, act }: { card: BoardCard; column: BoardColumnId; switches: BoardSwitches; isWorkspaceWorking: boolean; act: (action: CardAction) => void }) => {
  const openButton = card.runId ? (
    <button type="button" className="board-action is-quiet" data-pedido-open="" onClick={() => act({ type: "open" })}>
      Ver
    </button>
  ) : null;
  if (card.kind !== "pedido")
    return column === "pending" ? (
      <button type="button" className="board-action" data-board-move="working" onClick={() => act({ type: "move", to: "working" })}>
        Mandar a Claude
      </button>
    ) : null;
  if (column === "pending") return <PendingPedidoActions card={card} switches={switches} isWorkspaceWorking={isWorkspaceWorking} act={act} />;
  if (column === "review")
    return (
      <>
        {openButton}
        <button type="button" className="board-action is-quiet" data-pedido-ship="" title="Claude hace el commit y, si el repo usa PRs, abre uno; pide permiso antes de subir" onClick={() => act({ type: "ship" })}>
          Commit y PR
        </button>
        <button type="button" className="board-action" data-pedido-state="listo" onClick={() => act({ type: "state", state: "listo" })}>
          Listo
        </button>
      </>
    );
  if (column === "done")
    return (
      <button type="button" className="board-action is-quiet" data-pedido-state="pendiente" onClick={() => act({ type: "state", state: "pendiente" })}>
        Reabrir
      </button>
    );
  return openButton;
};

const deliveryFlag = (card: BoardCard, column: BoardColumnId, switches: BoardSwitches, isWorkspaceWorking: boolean) => {
  if (card.kind !== "pedido" || column !== "pending" || card.source !== "tu") return null;
  if (card.deliveredTo?.length) return <span className="board-flag">Claude ya lo vio</span>;
  if (card.queuePosition) return <span className="board-flag is-queue">{card.queuePosition === 1 ? "Sigue en la cola" : `${card.queuePosition}º en la cola`}</span>;
  if (isWorkspaceWorking && pedidoDelivery(card, switches) === "now") return <span className="board-flag">Le llega en el próximo paso</span>;
  return null;
};

const hasActions = (card: BoardCard, column: BoardColumnId, isWorkspaceWorking: boolean) => {
  if (card.kind !== "pedido") return column === "pending";
  if (column === "pending") return card.source !== "tu" || !isWorkspaceWorking || !card.deliveredTo?.length;
  if (column === "working") return Boolean(card.runId);
  return true;
};

export const BoardCardView = memo(({ card, column, switches, isWorkspaceWorking, effect, isDragging, isStackTarget, onAction, onDragStart }: BoardCardProps) => {
  const isPedido = card.kind === "pedido";
  const act = (action: CardAction) => onAction(card, column, action);
  const flag = deliveryFlag(card, column, switches, isWorkspaceWorking);
  const classNames = ["board-card", column === "working" && "is-working", effect, isDragging && "is-dragging", isStackTarget && "is-stack-target"].filter(Boolean).join(" ");
  return (
    <article
      className={classNames}
      draggable={isPedido || column === "pending"}
      data-board-kind={card.kind}
      data-board-id={card.id}
      data-board-column={column}
      onDragStart={(event) => onDragStart(event, card, column)}
    >
      <div className="board-card-top">
        {isPedido && card.number ? <span className="board-num">{`#${card.number}`}</span> : null}
        <CardBy card={card} />
        <span className="board-when">{relativeTime(card.updatedAt ?? card.createdAt ?? Date.now())}</span>
        {isPedido ? (
          <button type="button" className="board-delete" data-pedido-delete="" aria-label="Borrar pedido" title="Borrar" onClick={() => act({ type: "delete-pedido" })}>
            <CrossIcon sizePx={12} />
          </button>
        ) : card.kind === "annotation" && column === "pending" ? (
          <button type="button" className="board-delete" data-board-delete="" aria-label="Borrar anotación" title="Borrar" onClick={() => act({ type: "delete-card" })}>
            <CrossIcon sizePx={12} />
          </button>
        ) : null}
      </div>
      <p className="board-card-title">
        {column === "working" ? <PixelLoader /> : null}
        {card.title}
      </p>
      {card.detail ? <p className="board-card-detail">{card.detail}</p> : null}
      {card.note ? (
        <p className="board-card-note">
          <b>Claude:</b>
          {` ${card.note}`}
        </p>
      ) : null}
      {card.meta ? <span className="board-meta">{card.meta}</span> : null}
      {flag || hasActions(card, column, isWorkspaceWorking) ? (
        <div className="board-actions">
          {flag}
          <span className="spacer"></span>
          <CardActions card={card} column={column} switches={switches} isWorkspaceWorking={isWorkspaceWorking} act={act} />
        </div>
      ) : null}
    </article>
  );
});
