import "@/styles/app-update.css";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { readStoredText } from "@/utils/read-stored-text";
import { relativeTime } from "@/utils/relative-time";
import { savePref } from "@/utils/save-pref";
import { SwitchButton } from "../appearance/switch-button";
import { DISMISSED_UPDATE_STORAGE_KEY } from "./general-constants";
import { serverSettingsQuery } from "./general-queries";
import { UpdatePanel } from "./update-panel";
import { useSaveServerSettings } from "./use-save-server-settings";

interface AppGroupProps {
  isSectionShown: (key: string) => boolean;
}

const desktop = window.workspacesDesktop;
const PANEL_STATES = ["available", "downloading", "ready"];

const statusPill = (status: DesktopUpdateStatus, isDismissed: boolean) => {
  if (status.state === "none") return <span className="update-pill" data-tone="ok">Al día</span>;
  if (status.state === "available" && isDismissed) return <span className="update-pill" data-tone="new">{status.version} disponible</span>;
  if (status.state === "error") return <span className="update-pill" data-tone="error">Sin conexión</span>;
  return null;
};

const hintText = (status: DesktopUpdateStatus, isDismissed: boolean) => {
  if (status.state === "checking") return "Buscando una versión nueva…";
  if (status.state === "none") return status.checkedAt ? `Revisado ${relativeTime(status.checkedAt)}.` : "Tienes la última versión.";
  if (status.state === "available" && isDismissed) return "La omitiste. Puedes descargarla cuando quieras.";
  if (status.state === "error") return `No se pudo buscar actualizaciones: ${status.message ?? "sin respuesta del servidor"}.`;
  return "Busca versiones nuevas al abrir y cada 6 horas, y te pregunta antes de descargar.";
};

// The installed desktop app's version and its update; absent in the browser and in installs older than 0.2.1.
const useAppInfo = () => {
  const [info, setInfo] = useState<DesktopAppInfo | null>(null);
  useEffect(() => {
    if (!desktop?.getAppInfo) return;
    void desktop.getAppInfo().then(setInfo);
    return desktop.onUpdate?.((update) => setInfo((current) => (current ? { ...current, update } : current)));
  }, []);
  return info;
};

const VersionRow = ({ info }: { info: DesktopAppInfo }) => {
  const [dismissedVersion, setDismissedVersion] = useState(() => readStoredText(DISMISSED_UPDATE_STORAGE_KEY));
  const { update } = info;
  const isDismissed = update.state === "available" && update.version === dismissedVersion;
  const isPanelShown = PANEL_STATES.includes(update.state) && !isDismissed;
  const dismiss = () => {
    savePref(DISMISSED_UPDATE_STORAGE_KEY, update.version ?? "");
    setDismissedVersion(update.version ?? "");
  };

  return (
    <>
      <div className="settings-row">
        <div>
          <div className="settings-label update-version">
            Workspaces {info.version}
            {info.isPackaged && statusPill(update, isDismissed)}
          </div>
          <div className="settings-hint">{info.isPackaged ? hintText(update, isDismissed) : "Abierta desde el repo: no busca actualizaciones."}</div>
        </div>
        {info.isPackaged && !isPanelShown && (
          <div className="settings-actions">
            {isDismissed ? (
              <button type="button" className="settings-button" onClick={() => desktop?.downloadUpdate?.()}>
                Descargar {update.version}
              </button>
            ) : (
              <button
                type="button"
                className="settings-button is-ghost"
                disabled={update.state === "checking"}
                onClick={() => void desktop?.checkForUpdates?.()}
              >
                {update.state === "checking" ? "Buscando…" : "Buscar actualizaciones"}
              </button>
            )}
          </div>
        )}
      </div>
      {isPanelShown && <UpdatePanel status={update} canCancel={Boolean(info.canCancelDownload)} onDismiss={dismiss} />}
    </>
  );
};

// Ajustes → General → Aplicación: the version of the desktop app with its update, and whether :5180 rebuilds the UI on
// every change (workspaces-next/scripts/serve-app.mjs) or just serves the last build.
export const AppGroup = ({ isSectionShown }: AppGroupProps) => {
  const settings = useQuery(serverSettingsQuery);
  const saveSettings = useSaveServerSettings();
  const info = useAppInfo();
  const isRebuildOn = settings.data?.rebuildUi !== false;

  return (
    <section className="settings-group" data-settings-section="general" hidden={!isSectionShown("general")}>
      <h2>Aplicación</h2>
      <div className="settings-card">
        {info ? (
          <VersionRow info={info} />
        ) : (
          desktop && (
            <div className="settings-row">
              <div>
                <div className="settings-label">Versión</div>
                <div className="settings-hint">Esta instalación es anterior a la 0.2.1. Instala el .deb nuevo para ver la versión y actualizar desde aquí.</div>
              </div>
            </div>
          )
        )}
        <div className="settings-row">
          <div>
            <div className="settings-label">Recompilar la interfaz al cambiar el código</div>
            <div className="settings-hint">
              {isRebuildOn
                ? "Cada cambio en workspaces-next se recompila en unos 2 s. Apágalo si no estás editando Workspaces: ahorra RAM y CPU."
                : "Apagado: localhost:5180 sirve el último build y no recompila. Los cambios en el código no se verán hasta encenderlo."}
            </div>
          </div>
          <SwitchButton
            id="setting-rebuildUi"
            label="Recompilar la interfaz al cambiar el código"
            isOn={isRebuildOn}
            onToggle={() => saveSettings.mutate({ rebuildUi: !isRebuildOn })}
          />
        </div>
      </div>
    </section>
  );
};
