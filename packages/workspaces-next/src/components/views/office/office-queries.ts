import { queryOptions } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import type { CatalogEntry } from "./office-types";

interface Pedido {
  id: string;
  state: string;
}

const DONE_PEDIDO_STATES = ["listo", "revisar"];

// The board's open pedidos per workspace: Oficina pins them as notes on each room's whiteboard.
export const openPedidosQuery = (workspaceId: string) =>
  queryOptions({
    queryKey: ["office", workspaceId, "pedidos"],
    queryFn: ({ signal }) =>
      apiRequest<Pedido[]>(`/workspaces/${workspaceId}/pedidos`, { signal }).catch(
        (): Pedido[] => [],
      ),
    select: (pedidos) =>
      pedidos.filter((pedido) => !DONE_PEDIDO_STATES.includes(pedido.state)).length,
  });

const isCatalog = (value: unknown): value is { entries: CatalogEntry[] } =>
  typeof value === "object" && value !== null && "entries" in value && Array.isArray(value.entries);

export const gatherCatalogQuery = queryOptions({
  queryKey: ["gather", "catalog"],
  queryFn: async () => {
    const data: unknown = await fetch("/gather/catalog.json")
      .then((response) => (response.ok ? response.json() : null))
      .catch(() => null);
    return isCatalog(data) ? data.entries : [];
  },
  staleTime: Infinity,
});
