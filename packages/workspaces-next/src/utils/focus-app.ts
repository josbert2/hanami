// window.focus() can't bring back a window hidden in the desktop app's tray; its bridge can.
export const focusApp = () => {
  window.workspacesDesktop?.show?.();
  window.focus();
};
