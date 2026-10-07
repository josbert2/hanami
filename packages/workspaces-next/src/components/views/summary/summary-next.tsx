import type { DaySummary, SummaryActions } from "./summary-types";
import { nextAction } from "./utils/next-action";

interface SummaryNextProps {
  summary: DaySummary;
  actions: SummaryActions;
}

export const SummaryNext = ({ summary, actions }: SummaryNextProps) => {
  const { next } = summary;
  if (!next) {
    return (
      <section className="summary-card summary-next is-calm" aria-label="Qué sigue">
        <span className="summary-next-key">
          <i></i>Qué sigue
        </span>
        <p>Nada urgente: no hay permisos esperando, corridas paradas ni pedidos por revisar.</p>
      </section>
    );
  }
  const action = nextAction(
    next,
    summary.workspaces.find((workspace) => workspace.workspaceId === next.workspaceId),
    actions,
  );
  return (
    <section className="summary-card summary-next" aria-label="Qué sigue">
      <span className="summary-next-key">
        <i></i>Qué sigue
      </span>
      <p>{next.text}</p>
      <button type="button" className="sync-btn is-primary" onClick={action.run}>
        {action.label}
      </button>
    </section>
  );
};
