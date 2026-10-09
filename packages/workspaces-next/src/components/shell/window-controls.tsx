import { useEffect, useState } from "react";

// The Linux desktop app (packages/workspaces-linux) opens Workspaces in a window without a native frame and exposes
// this bridge from its preload. With it, Workspaces draws its own minimize / maximize / close and marks the headers
// as drag regions (styles/desktop.css); in the browser nothing changes.
type WindowState = { isMaximized: boolean; isFullScreen: boolean; isFocused: boolean };
type DesktopBridge = {
  minimize: () => void;
  toggleMaximize: () => void;
  close: () => void;
  getState: () => Promise<WindowState>;
  onState: (listener: (state: WindowState) => void) => () => void;
};

const desktop = (window as unknown as { workspacesDesktop?: DesktopBridge }).workspacesDesktop;
if (desktop) document.documentElement.classList.add("is-desktop");

const INITIAL_STATE: WindowState = { isMaximized: false, isFullScreen: false, isFocused: true };

const MinimizeIcon = () => (
  <svg viewBox="0 0 12 12" width="13" height="13" aria-hidden="true">
    <path d="M2.5 6h7" />
  </svg>
);

const MaximizeIcon = () => (
  <svg viewBox="0 0 12 12" width="13" height="13" aria-hidden="true">
    <rect x="2.5" y="2.5" width="7" height="7" rx="1.5" />
  </svg>
);

const RestoreIcon = () => (
  <svg viewBox="0 0 12 12" width="13" height="13" aria-hidden="true">
    <rect x="2" y="4" width="6" height="6" rx="1.3" />
    <path d="M4.5 2h4A1.5 1.5 0 0 1 10 3.5v4" />
  </svg>
);

const CloseIcon = () => (
  <svg viewBox="0 0 12 12" width="13" height="13" aria-hidden="true">
    <path d="M3 3l6 6M9 3l-6 6" />
  </svg>
);

// "header": inline at the end of the thread header, after its actions. "floating": fixed in the top-right corner, for
// screens without that header (login, views); hidden by CSS while an inline one is mounted.
export const WindowControls = ({ placement = "floating" }: { placement?: "header" | "floating" }) => {
  const [state, setState] = useState(INITIAL_STATE);

  useEffect(() => {
    if (!desktop) return;
    void desktop.getState().then(setState);
    return desktop.onState(setState);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("is-window-maximized", state.isMaximized || state.isFullScreen);
    root.classList.toggle("is-window-blurred", !state.isFocused);
  }, [state]);

  if (!desktop) return null;
  const isExpanded = state.isMaximized || state.isFullScreen;
  return (
    <div className={`window-controls is-${placement}`} role="group" aria-label="Ventana">
      {placement === "header" ? <span className="window-controls-sep" aria-hidden="true" /> : null}
      <button type="button" className="window-control" aria-label="Minimizar" data-tip="Minimizar" onClick={desktop.minimize}>
        <MinimizeIcon />
      </button>
      <button type="button" className="window-control" aria-label={isExpanded ? "Restaurar" : "Maximizar"} data-tip={isExpanded ? "Restaurar" : "Maximizar"} onClick={desktop.toggleMaximize}>
        {isExpanded ? <RestoreIcon /> : <MaximizeIcon />}
      </button>
      <button type="button" className="window-control is-close" aria-label="Cerrar" data-tip="Cerrar (sigue en la bandeja)" onClick={desktop.close}>
        <CloseIcon />
      </button>
    </div>
  );
};

