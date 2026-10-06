import { queryOptions } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import { sendJson } from "@/components/sidebar/sidebar-api";
import type { BoardData, BoardMoveResult, Pedido, PedidoDelivery, PedidoState } from "./board-types";

export const boardQueryKey = (workspaceId: string) => ["workspaces", workspaceId, "board"] as const;

export const boardQuery = (workspaceId: string) =>
  queryOptions({
    queryKey: boardQueryKey(workspaceId),
    queryFn: async ({ signal }) => {
      const [board, pedidos] = await Promise.all([
        apiRequest<BoardData>(`/workspaces/${workspaceId}/board`, { signal }).catch(() => null),
        apiRequest<Pedido[]>(`/workspaces/${workspaceId}/pedidos`, { signal }).catch((): Pedido[] => []),
      ]);
      return { board, pedidos };
    },
    staleTime: 0,
  });

const toResult = (error: unknown): BoardMoveResult => ({ error: error instanceof Error ? error.message : String(error) });

export const boardApi = (workspaceId: string) => {
  const base = `/workspaces/${workspaceId}`;
  return {
    createPedido: (title: string, detail: string) => sendJson<BoardMoveResult>(`${base}/pedidos`, "POST", { title, detail }).catch(toResult),
    patchPedido: (pedidoId: string, changes: { state?: PedidoState; delivery?: PedidoDelivery }) => sendJson<unknown>(`${base}/pedidos/${pedidoId}`, "PATCH", changes).catch(() => {}),
    deletePedido: (pedidoId: string) => sendJson<unknown>(`${base}/pedidos/${pedidoId}`, "DELETE").catch(() => {}),
    sendPedido: (pedidoId: string) => sendJson<BoardMoveResult>(`${base}/pedidos/${pedidoId}/send`, "POST").catch(toResult),
    shipPedido: (pedidoId: string) => sendJson<BoardMoveResult>(`${base}/pedidos/${pedidoId}/ship`, "POST").catch(toResult),
    moveCard: (kind: string, id: string, to: string) => sendJson<BoardMoveResult>(`${base}/board/move`, "POST", { kind, id, to }).catch(toResult),
    deleteCard: (kind: string, id: string) => sendJson<BoardMoveResult>(`${base}/board/delete`, "POST", { kind, id }).catch(toResult),
    stackCards: (target: { kind: string; id: string }, source: { kind: string; id: string }) => sendJson<unknown>(`${base}/board/stack`, "POST", { target, source }).catch(() => {}),
    removeFromStack: (stackId: string, item: { kind: string; id: string }) => sendJson<unknown>(`${base}/board/stack/${stackId}/remove`, "POST", item).catch(() => {}),
    dissolveStack: (stackId: string) => sendJson<unknown>(`${base}/board/stack/${stackId}`, "DELETE").catch(() => {}),
    deleteStack: (stackId: string) => sendJson<unknown>(`${base}/board/stack/${stackId}?cards=1`, "DELETE").catch(() => {}),
    sendStack: (stackId: string) => sendJson<BoardMoveResult>(`${base}/board/stack/${stackId}/send`, "POST", {}).catch(toResult),
    saveSwitch: (changes: { boardAuto?: boolean; boardQueue?: boolean }) => sendJson<unknown>(base, "PATCH", changes).catch(() => {}),
  };
};

