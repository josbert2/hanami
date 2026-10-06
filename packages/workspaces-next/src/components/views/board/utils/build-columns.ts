import { BOARD_COLUMNS } from "../board-constants";
import type { BoardCard, BoardColumnId, BoardData, BoardSwitches, Pedido } from "../board-types";
import { cardTime } from "./card-time";
import { pedidoDelivery } from "./pedido-delivery";

const columnOfState = (state: string): BoardColumnId => BOARD_COLUMNS.find((column) => column.state === state)?.id ?? "pending";

export const buildColumns = (pedidos: Pedido[], board: BoardData | null, switches: BoardSwitches) => {
  const columns: Record<BoardColumnId, BoardCard[]> = { pending: [], working: [], review: [], done: [] };
  for (const pedido of pedidos) columns[columnOfState(pedido.state)].push({ ...pedido, kind: "pedido" });
  for (const card of board?.pending ?? []) if (card.kind !== "run") columns.pending.push({ ...card, id: String(card.id) });
  for (const list of Object.values(columns)) list.sort((first, second) => cardTime(second) - cardTime(first));
  // In queue mode Pendiente reads in the order Claude will take them, each with its place.
  const queued = columns.pending
    .filter((card) => card.kind === "pedido" && card.source === "tu" && !card.deliveredTo?.length && pedidoDelivery(card, switches) === "queue")
    .sort((first, second) => (first.createdAt ?? 0) - (second.createdAt ?? 0))
    .map((card, index) => ({ ...card, queuePosition: index + 1 }));
  const queuedIds = new Set(queued.map((card) => card.id));
  columns.pending = [...queued, ...columns.pending.filter((card) => !(card.kind === "pedido" && queuedIds.has(card.id)))];
  return columns;
};
