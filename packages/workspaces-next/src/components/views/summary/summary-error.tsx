import { SUMMARY_ERROR_ICON_SIZE_PX } from "./summary-constants";
import { CloudOffIcon } from "./summary-icons";

interface SummaryErrorProps {
  message: string;
  isRetrying: boolean;
  onRetry: () => void;
}

export const SummaryError = ({ message, isRetrying, onRetry }: SummaryErrorProps) => (
  <section className="summary-card summary-error" role="alert">
    <CloudOffIcon sizePx={SUMMARY_ERROR_ICON_SIZE_PX} />
    <div className="summary-error-text">
      <b>No se pudo cargar el resumen</b>
      <p>Revisa que el servidor de Workspaces esté levantado y vuelve a intentarlo.</p>
      <code>{message}</code>
      <button type="button" className="sync-btn" disabled={isRetrying} onClick={onRetry}>
        {isRetrying ? "Reintentando…" : "Reintentar"}
      </button>
    </div>
  </section>
);
