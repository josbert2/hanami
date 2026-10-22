// The bridge Workspaces Next looks for: with it, the UI draws its own title bar controls and drag regions.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("workspacesDesktop", {
  platform: process.platform,
  minimize: () => ipcRenderer.send("window:minimize"),
  toggleMaximize: () => ipcRenderer.send("window:toggle-maximize"),
  close: () => ipcRenderer.send("window:close"),
  quit: () => ipcRenderer.send("window:quit"),
  // A click on a system notification brings the window back, even from the tray.
  show: () => ipcRenderer.send("window:show"),
  // Dock badge, urgent hint and tray icon (components/island/tab-favicon.tsx in workspaces-next).
  setAttention: (attention) => ipcRenderer.send("window:attention", attention),
  getState: () => ipcRenderer.invoke("window:get-state"),
  onState: (listener) => {
    const handler = (_event, state) => listener(state);
    ipcRenderer.on("window-state", handler);
    return () => ipcRenderer.removeListener("window-state", handler);
  },
  // Ajustes → General → Aplicación: the installed version and the update, downloaded only when asked.
  getAppInfo: () => ipcRenderer.invoke("app:info"),
  checkForUpdates: () => ipcRenderer.invoke("app:check-updates"),
  downloadUpdate: () => ipcRenderer.send("app:download-update"),
  cancelDownload: () => ipcRenderer.send("app:cancel-download"),
  installUpdate: () => ipcRenderer.send("app:install-update"),
  onUpdate: (listener) => {
    const handler = (_event, status) => listener(status);
    ipcRenderer.on("app-update", handler);
    return () => ipcRenderer.removeListener("app-update", handler);
  },
});
