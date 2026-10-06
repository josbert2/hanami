import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useCallback, useState } from "react";
import { notify } from "@/components/notify/notify";
import { escapeHtml } from "@/components/thread/utils/escape-html";
import { useRunsStore } from "@/live/runs-store";
import type { CardAction } from "./board-card";
import { BOARD_COLUMNS, BOARD_MOVES } from "./board-constants";
import { boardApi, boardQueryKey } from "./board-queries";
import type { StackAction } from "./board-stack";
import { useBoardStore } from "./board-store";
import type { BoardCard, BoardColumnId, BoardMoveResult, BoardStack, CardEffect } from "./board-types";
import type { DraggedCard, StackTarget } from "./use-board-drag";
import { cardKey } from "./utils/card-key";

interface BoardWork {
  key: string | null;
  effect: CardEffect | null;
  work: () => Promise<unknown>;
}

const notifyError = (title: string, result: BoardMoveResult) => notify({ kind: "error", title, body: escapeHtml(result.error ?? "") });

export const useBoardActions = (workspaceId: string | null, stacks: BoardStack[]) => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const toggleStack = useBoardStore((store) => store.toggleStack);
  const [effects, setEffects] = useState<Record<string, CardEffect>>({});

  const reload = useCallback(() => (workspaceId ? queryClient.invalidateQueries({ queryKey: boardQueryKey(workspaceId) }) : Promise.resolve()), [queryClient, workspaceId]);

  // Each write marks its card (moving or leaving) until the board comes back from the server.
  const boardWrite = useMutation({
    mutationFn: async ({ key, effect, work }: BoardWork) => {
      if (key && effect) setEffects((current) => ({ ...current, [key]: effect }));
      try {
        await work();
        await reload();
      } finally {
        if (key) setEffects(({ [key]: _done, ...rest }) => rest);
      }
    },
  });
  const write = boardWrite.mutate;

  const sendPedido = useCallback(
    (pedidoId: string) => {
      if (!workspaceId) return;
      write({
        key: `pedido:${pedidoId}`,
        effect: "is-moving",
        work: async () => {
          const result = await boardApi(workspaceId).sendPedido(pedidoId);
          if (result.error) notifyError("No se pudo mandar", result);
          else if (result.queued) notify({ kind: "info", title: "Claude ya está trabajando", body: "Le llega en su próximo paso y te avisa en el hilo." });
          else if (result.busy) notify({ kind: "info", title: "Claude está ocupado", body: "Con el tablero manual, mándalo cuando termine lo que está haciendo." });
        },
      });
    },
    [workspaceId, write],
  );

  const moveCard = useCallback(
    (card: { kind: string; id: string }, to: BoardColumnId) => {
      if (!workspaceId) return;
      const api = boardApi(workspaceId);
      if (card.kind === "pedido") {
        if (to === "working") return sendPedido(card.id);
        const column = BOARD_COLUMNS.find((candidate) => candidate.id === to);
        if (column) write({ key: cardKey(card), effect: "is-moving", work: () => api.patchPedido(card.id, { state: column.state }) });
        return;
      }
      if (!BOARD_MOVES.has(`${card.kind}:${to}`)) return;
      write({
        key: cardKey(card),
        effect: "is-moving",
        work: async () => {
          const result = await api.moveCard(card.kind, card.id, to);
          if (result.error) notifyError("No se pudo mover", result);
          else if (result.queued) notify({ kind: "info", title: "Quedó en cola", body: "El workspace está trabajando; lo toma al terminar." });
        },
      });
    },
    [sendPedido, workspaceId, write],
  );

  const openPedidoRun = useCallback(
    (card: BoardCard) => {
      if (!workspaceId) return;
      const { runs, finishedRuns } = useRunsStore.getState();
      const run = [...Object.values(runs), ...Object.values(finishedRuns)].find((candidate) => candidate.runId === card.runId);
      if (run?.sessionId) return void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId, sessionId: run.sessionId } });
      void navigate({ to: "/w/$workspaceId", params: { workspaceId } });
    },
    [navigate, workspaceId],
  );

  const onCardAction = useCallback(
    (card: BoardCard, _column: BoardColumnId, action: CardAction) => {
      if (!workspaceId) return;
      const api = boardApi(workspaceId);
      const key = cardKey(card);
      if (action.type === "move") return moveCard(card, action.to);
      if (action.type === "send") return sendPedido(card.id);
      if (action.type === "open") return openPedidoRun(card);
      if (action.type === "deliver") return write({ key, effect: "is-moving", work: () => api.patchPedido(card.id, { delivery: action.delivery }) });
      if (action.type === "state") return write({ key, effect: "is-moving", work: () => api.patchPedido(card.id, { state: action.state }) });
      if (action.type === "delete-pedido") return write({ key, effect: "is-leaving", work: () => api.deletePedido(card.id) });
      if (action.type === "delete-card")
        return write({
          key,
          effect: "is-leaving",
          work: async () => {
            const result = await api.deleteCard(card.kind, card.id);
            if (result.error) notifyError("No se pudo borrar", result);
          },
        });
      write({
        key,
        effect: "is-moving",
        work: async () => {
          const result = await api.shipPedido(card.id);
          if (result.error) notifyError("No se pudo mandar", result);
          else notify({ kind: "info", title: "Claude prepara el commit", body: "Te pide permiso antes de subir nada. Lo ves en el hilo." });
        },
      });
    },
    [moveCard, openPedidoRun, sendPedido, workspaceId, write],
  );

  const onStackAction = useCallback(
    (stack: BoardStack, members: BoardCard[], action: StackAction) => {
      if (!workspaceId) return;
      const api = boardApi(workspaceId);
      const key = `stack:${stack.id}`;
      if (action.type === "toggle") return toggleStack(stack.id);
      if (action.type === "remove") return write({ key: null, effect: null, work: () => api.removeFromStack(stack.id, { kind: action.item.kind, id: action.item.id }) });
      if (action.type === "dissolve") return write({ key: null, effect: null, work: () => api.dissolveStack(stack.id) });
      if (action.type === "delete") {
        if (!window.confirm(`¿Borrar la pila y sus ${members.length} tarjetas? Las anotaciones y pedidos de adentro se borran.`)) return;
        return write({ key, effect: "is-leaving", work: () => api.deleteStack(stack.id) });
      }
      write({
        key,
        effect: "is-moving",
        work: async () => {
          const result = await api.sendStack(stack.id);
          if (result.error) notifyError("No se pudo mandar la pila", result);
          else if (result.queued) notify({ kind: "info", title: "Pila mandada", body: `Quedó como pedido #${result.pedido?.number}: Claude la toma en su próximo paso.` });
        },
      });
    },
    [toggleStack, workspaceId, write],
  );

  const stackCards = useCallback(
    (dragged: DraggedCard, target: StackTarget) => {
      if (!workspaceId) return;
      const stack = stacks.find((candidate) => candidate.id === target.id && target.kind === "stack");
      const stackTarget = stack?.items[0] ?? target;
      write({ key: null, effect: null, work: () => boardApi(workspaceId).stackCards(stackTarget, { kind: dragged.kind, id: dragged.id }) });
    },
    [stacks, workspaceId, write],
  );

  return { effects, reload, moveCard, onCardAction, onStackAction, stackCards };
};
