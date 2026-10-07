import { SUMMARY_SKELETON_ROWS } from "./summary-constants";

interface SkeletonCardProps {
  leadClass: string;
}

const SKELETON_ROW_KEYS = Array.from({ length: SUMMARY_SKELETON_ROWS }, (_, index) => index);
const KPI_KEYS = ["runs", "commits", "review", "cost"];

const SkeletonCard = ({ leadClass }: SkeletonCardProps) => (
  <div className="summary-card">
    <i className="summary-sk is-title"></i>
    {SKELETON_ROW_KEYS.map((key) => (
      <div key={key} className="summary-sk-row">
        <i className={`summary-sk ${leadClass}`}></i>
        <i className="summary-sk is-line"></i>
      </div>
    ))}
  </div>
);

export const SummarySkeleton = () => (
  <div className="summary-loading" aria-busy="true">
    <div className="summary-card summary-next is-loading" aria-hidden="true">
      <i className="summary-sk is-next-key"></i>
      <i className="summary-sk is-next-line"></i>
      <i className="summary-sk is-next-line is-short"></i>
    </div>
    <div className="summary-card summary-kpis" aria-hidden="true">
      {KPI_KEYS.map((key) => (
        <div key={key} className="summary-kpi">
          <i className="summary-sk is-kpi-label"></i>
          <i className="summary-sk is-kpi-value"></i>
          <i className="summary-sk is-kpi-sub"></i>
        </div>
      ))}
    </div>
    <div className="summary-cols" aria-hidden="true">
      <SkeletonCard leadClass="is-time" />
      <SkeletonCard leadClass="is-ico" />
    </div>
    <p className="summary-loading-note" role="status">
      Leyendo el registro de corridas, el tablero y el git de tus workspaces…
    </p>
  </div>
);
