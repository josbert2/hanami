export type BoardColumnId = "pending" | "working" | "review" | "done";
export type PedidoState = "pendiente" | "trabajando" | "revisar" | "listo";
export type PedidoDelivery = "now" | "queue" | "hold";
export type BoardCardKind = "pedido" | "annotation" | "issue" | "run";
export type CardEffect = "is-moving" | "is-leaving";

export interface BoardColumn {
  id: BoardColumnId;
  state: PedidoState;
  label: string;
  hint: string;
}

export interface Pedido {
  id: string;
  number?: number;
  title: string;
  detail?: string;
  state: PedidoState;
  source: "tu" | "claude";
  createdAt: number;
  updatedAt?: number;
  runId?: string | null;
  deliveredTo?: string[];
  delivery?: PedidoDelivery | null;
  note?: string;
}

export interface BoardPendingCard {
  kind: BoardCardKind;
  id: string | number;
  title: string;
  meta?: string;
  url?: string;
  createdAt?: number;
  updatedAt?: number;
}

export interface BoardStackItem {
  kind: string;
  id: string;
}

export interface BoardStack {
  id: string;
  items: BoardStackItem[];
  createdAt?: number;
}

export interface BoardData {
  agentationOnline?: boolean;
  stacks?: BoardStack[];
  pending?: BoardPendingCard[];
}

export interface BoardCard {
  kind: BoardCardKind;
  id: string;
  title: string;
  detail?: string;
  note?: string;
  meta?: string;
  number?: number;
  source?: "tu" | "claude";
  createdAt?: number;
  updatedAt?: number;
  runId?: string | null;
  deliveredTo?: string[];
  delivery?: PedidoDelivery | null;
  queuePosition?: number;
}

export interface BoardSwitches {
  isAuto: boolean;
  isQueue: boolean;
}

export interface BoardMoveResult {
  error?: string;
  queued?: boolean;
  busy?: boolean;
  runId?: string;
  deliverLive?: boolean;
  pedido?: { number?: number };
}
