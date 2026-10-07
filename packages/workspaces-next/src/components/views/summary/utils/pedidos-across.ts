import type { SummaryPedidos, SummaryWorkspace, WorkspacePedido } from "../summary-types";

export const pedidosAcross = (workspaces: SummaryWorkspace[], state: keyof Omit<SummaryPedidos, "listoHoy">): WorkspacePedido[] =>
  workspaces
    .flatMap((workspace) => workspace.pedidos[state].map((pedido) => ({ ...pedido, workspaceId: workspace.workspaceId, workspaceName: workspace.name, workspaceColor: workspace.color })))
    .sort((first, second) => (second.updatedAt ?? 0) - (first.updatedAt ?? 0));
