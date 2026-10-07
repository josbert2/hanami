import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import { useGoToView } from "@/hooks/use-go-to-view";
import { useLiveEvent } from "@/live/use-live-event";
import type { Pedido } from "@/components/views/board/board-types";

const pedidosCountQueryKey = (workspaceId: string) => ["workspaces", workspaceId, "pedidos"] as const;

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

// The board's open pedidos, next to the session title: how many are waiting and how many are ready to review.
// Hidden while there are none; a click opens the board.
export const PedidosChip = ({ workspaceId }: { workspaceId: string }) => {
  const queryClient = useQueryClient();
  const goToView = useGoToView();
  const pedidos = useQuery({
    queryKey: pedidosCountQueryKey(workspaceId),
    queryFn: ({ signal }) => apiRequest<Pedido[]>(`/workspaces/${workspaceId}/pedidos`, { signal }),
  });
  useLiveEvent("pedidos", (event) => {
    if (typeof event.workspaceId === "string") void queryClient.invalidateQueries({ queryKey: pedidosCountQueryKey(event.workspaceId) });
  });

  const list = pedidos.data ?? [];
  const count = (state: Pedido["state"]) => list.filter((pedido) => pedido.state === state).length;
  const [pending, working, review] = [count("pendiente"), count("trabajando"), count("revisar")];
  const open = pending + working + review;
  if (!open) return <button type="button" className="pedidos-chip" id="thread-pedidos" hidden />;

  const parts = [pending ? plural(pending, "pendiente") : "", working ? `${working} en curso` : "", review ? `${review} para revisar` : ""].filter(Boolean);
  const tip = `${open} ${open === 1 ? "pedido" : "pedidos"} en el tablero · ${parts.join(" · ")}`;
  return (
    <button
      type="button"
      className="pedidos-chip"
      id="thread-pedidos"
      data-status={review ? "review" : working ? "working" : "pending"}
      data-tone={open >= 8 ? "hot" : open >= 4 ? "warm" : "calm"}
      data-tip={tip}
      aria-label={`${tip}. Abrir el tablero`}
      onClick={() => void goToView("board")}
    >
      <svg viewBox="0 0 24 24" className="ichip-icon" aria-hidden="true">
        <rect x="3" y="4" width="5" height="16" rx="1.5"></rect>
        <rect x="10" y="4" width="5" height="10" rx="1.5"></rect>
        <rect x="17" y="4" width="4" height="6" rx="1.5"></rect>
      </svg>
      <span>{open}</span>
      <span className="ichip-badge"></span>
    </button>
  );
};
