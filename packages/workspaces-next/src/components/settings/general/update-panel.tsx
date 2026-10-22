import { formatMegabytes } from "@/utils/format-megabytes";

interface UpdatePanelProps {
  status: DesktopUpdateStatus;
  canCancel: boolean;
  onDismiss: () => void;
}

const desktop = window.workspacesDesktop;

const releaseDateText = (releaseDate?: string) =>
  releaseDate ? `publicada el ${new Date(releaseDate).toLocaleDateString("es", { day: "numeric", month: "long" })}` : "";

const detailsText = (status: DesktopUpdateStatus) =>
  [status.size ? formatMegabytes(status.size) : "", releaseDateText(status.releaseDate)].filter(Boolean).join(" · ");

const DownloadIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 4v11m0 0-4-4m4 4 4-4M5 19h14" />
  </svg>
);

const CheckIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
);

// The new version, offered before anything is downloaded: download it or not, watch it come down, then install it.
export const UpdatePanel = ({ status, canCancel, onDismiss }: UpdatePanelProps) => {
  if (status.state === "available") {
    return (
      <div className="update-panel" data-state="available">
        <span className="update-icon">
          <DownloadIcon />
        </span>
        <div className="update-body">
          <div className="update-title">Versión {status.version} disponible</div>
          <div className="update-detail">{detailsText(status) || "Lista para descargar."}</div>
        </div>
        <div className="update-actions">
          <button type="button" className="settings-button is-ghost" onClick={onDismiss}>
            Ahora no
          </button>
          <button type="button" className="settings-button is-primary" onClick={() => desktop?.downloadUpdate?.()}>
            Descargar
          </button>
        </div>
      </div>
    );
  }

  if (status.state === "downloading") {
    const percent = status.percent ?? 0;
    const progress = status.size
      ? `${formatMegabytes(status.transferred ?? 0)} de ${formatMegabytes(status.size)}`
      : "";
    const speed = status.bytesPerSecond ? `${formatMegabytes(status.bytesPerSecond)}/s` : "";
    return (
      <div className="update-panel" data-state="downloading">
        <span className="update-icon">
          <DownloadIcon />
        </span>
        <div className="update-body">
          <div className="update-title">
            Descargando la versión {status.version} <span className="update-percent">{percent} %</span>
          </div>
          <div
            className="update-bar"
            role="progressbar"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Descarga de la versión ${status.version}`}
          >
            <i style={{ transform: `scaleX(${percent / 100})` }}></i>
          </div>
          <div className="update-detail">{[progress, speed].filter(Boolean).join(" · ") || "Empezando…"}</div>
        </div>
        {canCancel && (
          <div className="update-actions">
            <button type="button" className="settings-button is-ghost" onClick={() => desktop?.cancelDownload?.()}>
              Cancelar
            </button>
          </div>
        )}
      </div>
    );
  }

  if (status.state === "ready") {
    return (
      <div className="update-panel" data-state="ready">
        <span className="update-icon">
          <CheckIcon />
        </span>
        <div className="update-body">
          <div className="update-title">La versión {status.version} está lista</div>
          <div className="update-detail">
            La app se cierra y se abre en la nueva versión; las corridas siguen en el servidor. Te pedirá la contraseña
            para instalarla. Si prefieres, se instala sola cuando salgas de la app.
          </div>
        </div>
        <div className="update-actions">
          <button type="button" className="settings-button is-primary" onClick={() => desktop?.installUpdate?.()}>
            Actualizar y reiniciar
          </button>
        </div>
      </div>
    );
  }

  return null;
};
