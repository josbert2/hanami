import { SummaryCard } from "./summary-card";
import { SUMMARY_PEDIDOS_SHOWN } from "./summary-constants";
import { BoardIcon } from "./summary-icons";
import type { DaySummary, SummaryActions } from "./summary-types";
import { countLabel } from "./utils/count-label";
import { pedidosAcross } from "./utils/pedidos-across";

interface SummaryBoardProps {
  summary: DaySummary;
  actions: SummaryActions;
}

export const SummaryBoard = ({ summary, actions }: SummaryBoardProps) => {
  const { totals, workspaces } = summary;
  const pending = pedidosAcross(workspaces, "pendiente");
  const shownPending = pending.slice(0, SUMMARY_PEDIDOS_SHOWN);
  const hiddenPending = pending.length - shownPending.length;
  const inReview = workspaces.filter((workspace) => workspace.pedidos.revisar.length);
  const doneCount = workspaces.reduce((total, workspace) => total + workspace.pedidos.listoHoy, 0);
  const reviewDescription = inReview.map((workspace) => `${workspace.pedidos.revisar.length} en ${workspace.name}`).join(", ");
  return (
    <SummaryCard
      icon={<BoardIcon />}
      title="Tablero"
      aside={<span className="summary-count">{`${countLabel(totals.pedidosPendientes, "pendiente", "pendientes")} · ${totals.pedidosRevisar} por revisar`}</span>}
    >
      <p className="summary-sub">Pendiente</p>
      {shownPending.length ? (
        <ul className="summary-rows is-tight">
          {shownPending.map((pedido) => (
            <li key={`${pedido.workspaceId}-${pedido.id}`}>
              <button type="button" className="summary-row" onClick={() => actions.openBoard(pedido.workspaceId)}>
                <span className="summary-time">{pedido.number === undefined ? "" : `#${pedido.number}`}</span>
                <span className="summary-row-text">
                  <b>{pedido.title}</b>
                </span>
                <span className="summary-ws">
                  <i className="summary-dot" style={{ "--dot": pedido.workspaceColor }}></i>
                  <span>{pedido.workspaceName}</span>
                </span>
              </button>
            </li>
          ))}
          {hiddenPending > 0 ? (
            <li className="summary-more">
              <span className="summary-time"></span>
              <span className="summary-row-text">{`y ${countLabel(hiddenPending, "pedido pendiente más", "pedidos pendientes más")}`}</span>
            </li>
          ) : null}
        </ul>
      ) : (
        <p className="summary-empty-line">No hay pedidos pendientes.</p>
      )}
      <p className="summary-sub">En Revisar</p>
      {inReview.length ? (
        <>
          <div className="summary-stack" role="img" aria-label={`${countLabel(totals.pedidosRevisar, "pedido", "pedidos")} en Revisar: ${reviewDescription}`}>
            {inReview.map((workspace) => (
              <i key={workspace.workspaceId} style={{ flexGrow: workspace.pedidos.revisar.length, "--dot": workspace.color }}></i>
            ))}
          </div>
          <div className="summary-legend">
            {inReview.map((workspace) => (
              <button key={workspace.workspaceId} type="button" onClick={() => actions.openBoard(workspace.workspaceId)}>
                <i className="summary-dot" style={{ "--dot": workspace.color }}></i>
                {`${workspace.name} ${workspace.pedidos.revisar.length}`}
              </button>
            ))}
            {doneCount ? <span className="summary-note">{`${countLabel(doneCount, "pedido pasó", "pedidos pasaron")} a Listo`}</span> : null}
          </div>
        </>
      ) : (
        <p className="summary-empty-line">Nada esperando tu revisión.</p>
      )}
    </SummaryCard>
  );
};
