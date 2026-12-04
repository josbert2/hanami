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

// Versión de la app y su actualización para General: el estado va en la franja de chips y el panel de la versión nueva
// (descargar, progreso, reiniciar) a lo ancho debajo.
export const useAppUpdate = () => {
  const info = useAppInfo();
  const [dismissedVersion, setDismissedVersion] = useState(() => readStoredText(DISMISSED_UPDATE_STORAGE_KEY));
  const update = info?.update;
  const isDismissed = update?.state === "available" && update.version === dismissedVersion;
  const isPanelShown = Boolean(info?.isPackaged && update && PANEL_STATES.includes(update.state) && !isDismissed);
  const dismiss = () => {
    savePref(DISMISSED_UPDATE_STORAGE_KEY, update?.version ?? "");
    setDismissedVersion(update?.version ?? "");
  };
  return { info, isDismissed, isPanelShown, dismiss };
};

// Fila de la versión: si está al día, cuándo se revisó y el botón para buscar o bajar la omitida.
export const AppVersionRow = ({ app }: { app: ReturnType<typeof useAppUpdate> }) => {
  const { info, isDismissed, isPanelShown } = app;
  if (!info) {
    return (
      <div className="settings-row">
        <div>
          <div className="settings-label">Versión</div>
          <div className="settings-hint">{desktop ? "Esta instalación es anterior a la 0.2.1. Instala el .deb nuevo para actualizar desde aquí." : "Abierta en el navegador: la versión y las actualizaciones se ven en la app de escritorio."}</div>
        </div>
      </div>
    );
  }
  const { update } = info;
  return (
    <div className="settings-row">
      <div>
        <div className="settings-label update-version">
          Workspaces {info.version}
          {info.isPackaged && statusPill(update, isDismissed)}
        </div>
        <div className="settings-hint">{info.isPackaged ? hintText(update, isDismissed) : "Abierta desde el repo: no busca actualizaciones."}</div>
      </div>
      {info.isPackaged && !isPanelShown ? (
        isDismissed ? (
          <button type="button" className="settings-button" onClick={() => desktop?.downloadUpdate?.()}>
            Descargar {update.version}
          </button>
        ) : (
          <button type="button" className="settings-button is-ghost" disabled={update.state === "checking"} onClick={() => void desktop?.checkForUpdates?.()}>
            {update.state === "checking" ? "Buscando…" : "Buscar actualizaciones"}
          </button>
        )
      ) : null}
    </div>
  );
};

export const AppUpdatePanel = ({ app }: { app: ReturnType<typeof useAppUpdate> }) =>
  app.isPanelShown && app.info ? <UpdatePanel status={app.info.update} canCancel={Boolean(app.info.canCancelDownload)} onDismiss={app.dismiss} /> : null;

// Whether :5180 rebuilds the UI on every change (workspaces-next/scripts/serve-app.mjs) or just serves the last build.
export const RebuildRow = () => {
  const settings = useQuery(serverSettingsQuery);
  const saveSettings = useSaveServerSettings();
  const isRebuildOn = settings.data?.rebuildUi !== false;
  return (
    <div className="settings-row">
      <div>
        <div className="settings-label">Recompilar la interfaz al cambiar el código</div>
        <div className="settings-hint">
          {isRebuildOn
            ? "Cada cambio en workspaces-next se recompila en unos 2 s. Apágalo si no estás editando Workspaces: ahorra RAM y CPU."
            : "Apagado: localhost:5180 sirve el último build y no recompila. Los cambios en el código no se verán hasta encenderlo."}
        </div>
      </div>
      <SwitchButton id="setting-rebuildUi" label="Recompilar la interfaz al cambiar el código" isOn={isRebuildOn} onToggle={() => saveSettings.mutate({ rebuildUi: !isRebuildOn })} />
    </div>
  );
};

// Windows app only: run the backend with the Node that came with the app, or from the repo in WSL. Changing it restarts the app.
export const BackendRow = () => {
  const [modes, setModes] = useState<DesktopBackendModes | null>(null);
  const [error, setError] = useState("");
  const [isSwitching, setIsSwitching] = useState(false);
  useEffect(() => {
    void desktop?.getBackendMode?.().then(setModes);
  }, []);
  if (!modes) return null;
  const pick = (mode: DesktopBackendModes["mode"]) => {
    if (mode === modes.mode) return;
    setIsSwitching(true);
    setError("");
    desktop?.setBackendMode?.(mode).catch((reason: unknown) => {
      setIsSwitching(false);
      setError(String(reason));
    });
  };
  return (
    <div className="settings-row">
      <div>
        <div className="settings-label">Backend</div>
        <div className="settings-hint">
          {error ||
            (isSwitching
              ? "Reiniciando la app…"
              : modes.mode === "windows"
                ? "Corre en Windows con lo que trae la app. No necesita WSL."
                : "Corre en WSL (Ubuntu) desde el repo, en localhost:4360 y 5180.")}
        </div>
      </div>
      <select className="settings-input" id="setting-backend" aria-label="Backend" value={modes.mode} disabled={isSwitching} onChange={(event) => pick(event.target.value as DesktopBackendModes["mode"])}>
        <option value="windows" disabled={!modes.windowsAvailable}>
          Windows
        </option>
        <option value="wsl" disabled={!modes.wslAvailable}>
          WSL{modes.wslAvailable ? "" : " (no instalado)"}
        </option>
      </select>
    </div>
  );
};
