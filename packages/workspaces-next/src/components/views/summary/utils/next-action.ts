import type { NextAction, SummaryActions, SummaryNext, SummaryWorkspace } from "../summary-types";

export const nextAction = (next: SummaryNext, workspace: SummaryWorkspace | undefined, actions: SummaryActions): NextAction => {
  switch (next.kind) {
    case "approval":
      return { label: "Responder el permiso", run: () => actions.openSession(next.workspaceId, workspace?.waiting[0]?.sessionId) };
    case "stopped":
      return { label: "Retomar la corrida", run: () => actions.openSession(next.workspaceId, workspace?.stopped[0]?.sessionId) };
    case "review":
      return { label: "Revisar en el tablero", run: () => actions.openBoard(next.workspaceId) };
    case "pending":
      return { label: "Abrir el tablero", run: () => actions.openBoard(next.workspaceId) };
    case "commit":
      return { label: `Abrir ${workspace?.name ?? "el workspace"}`, run: () => actions.openWorkspace(next.workspaceId) };
  }
};
