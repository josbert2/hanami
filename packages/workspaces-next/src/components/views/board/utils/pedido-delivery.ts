import type { BoardCard, BoardSwitches, PedidoDelivery } from "../board-types";

// How a pending pedido of yours reaches Claude: its own choice, or what the board's switches say.
export const pedidoDelivery = (card: BoardCard, switches: BoardSwitches): PedidoDelivery => card.delivery ?? (!switches.isAuto ? "hold" : switches.isQueue ? "queue" : "now");
