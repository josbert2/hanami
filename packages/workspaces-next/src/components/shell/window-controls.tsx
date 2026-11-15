import { CLOSE_X_PATHS } from "@/components/icons/close-x";
import { useEffect, useState } from "react";

// The Linux desktop app (packages/workspaces-linux) opens Workspaces in a window without a native frame and exposes
// this bridge from its preload. With it, Workspaces draws its own minimize / maximize / close and marks the headers
// as drag regions (styles/desktop.css); in the browser nothing changes.
const desktop = window.workspacesDesktop;
if (desktop) document.documentElement.classList.add("is-desktop");

// Windows app: the drag regions are --desktop-region (styles/desktop.css), not app-region, so dragging is asked of the
// app here: press to move the window, double click to maximize, like a native title bar.
const tauri = (window as Window & { __TAURI_INTERNALS__?: { invoke: (command: string) => Promise<unknown> } }).__TAURI_INTERNALS__;
if (desktop?.platform === "win32" && tauri) {
  document.documentElement.classList.add("is-win32");
  document.addEventListener("mousedown", (event) => {
    if (event.button !== 0 || !(event.target instanceof Element)) return;
    if (getComputedStyle(event.target).getPropertyValue("--desktop-region").trim() !== "drag") return;
    event.preventDefault();
    void tauri.invoke(event.detail === 2 ? "window_toggle_maximize" : "window_start_dragging");
  });
}

const INITIAL_STATE: DesktopWindowState = { isMaximized: false, isFullScreen: false, isFocused: true };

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
  <svg fill="none" viewBox="0 0 14 14" width="13" height="13" aria-hidden="true">
    {CLOSE_X_PATHS}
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
  // The bridge's functions are called with no arguments: handing them the click event makes contextBridge try to clone
  // it, which throws, and the button silently does nothing.
  const isExpanded = state.isMaximized || state.isFullScreen;
  return (
    <div className={`window-controls is-${placement}`} role="group" aria-label="Ventana">
      {placement === "header" ? <span className="window-controls-sep" aria-hidden="true" /> : null}
      <button type="button" className="window-control" aria-label="Minimizar" data-tip="Minimizar" onClick={() => desktop.minimize()}>
        <MinimizeIcon />
      </button>
      <button type="button" className="window-control" aria-label={isExpanded ? "Restaurar" : "Maximizar"} data-tip={isExpanded ? "Restaurar" : "Maximizar"} onClick={() => desktop.toggleMaximize()}>
        {isExpanded ? <RestoreIcon /> : <MaximizeIcon />}
      </button>
      <button type="button" className="window-control is-close" aria-label="Cerrar" data-tip="Cerrar (sigue en la bandeja)" onClick={() => desktop.close()}>
        <CloseIcon />
      </button>
    </div>
  );
};

