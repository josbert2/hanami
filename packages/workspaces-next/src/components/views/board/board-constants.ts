import type { BoardColumn, BoardColumnId } from "./board-types";

export const BOARD_COLUMNS: BoardColumn[] = [
  { id: "pending", state: "pendiente", label: "Pendiente", hint: "Por hacer" },
  { id: "working", state: "trabajando", label: "Trabajando", hint: "Claude en eso ahora" },
  { id: "review", state: "revisar", label: "Para revisar", hint: "Terminó; míralo y márcalo" },
  { id: "done", state: "listo", label: "Listo", hint: "Revisado" },
];

export const BOARD_EMPTY_TEXT: Record<BoardColumnId, string> = {
  pending: "Anota arriba lo que haya que hacer.",
  working: "Nada en marcha.",
  review: "Nada para revisar.",
  done: "Todavía nada listo.",
};

export const BOARD_MOVES = new Set(["annotation:working", "issue:working"]);

// The "Gestor de pedidos": the face on the cards Claude wrote and on its tool calls in the thread.
export const KEEPER = { name: "Gestor de pedidos", avatar: { shape: "pocket", emotion: "focused", color: "orange" } };

export const KEEPER_CARD_AVATAR_PX = 18;
export const KEEPER_HEADER_AVATAR_PX = 22;
export const AVATAR_RESOLUTION_SCALE = 2;
export const BOARD_RELOAD_DEBOUNCE_MS = 400;
export const STACK_PREVIEW_START = 1;
export const STACK_PREVIEW_END = 3;
export const PEDIDO_TITLE_MAX_LENGTH = 200;
export const PEDIDO_DETAIL_MAX_LENGTH = 600;
