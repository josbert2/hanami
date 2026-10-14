// The capture cards' bridge: new captures come in from the main process; copy / save / edit / dismiss go back to it.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("quickCaptures", {
  onAdd: (listener) => ipcRenderer.on("quick:add", (_event, capture) => listener(capture)),
  layout: (height) => ipcRenderer.send("quick:layout", Number(height)),
  copy: (id) => ipcRenderer.invoke("quick:copy", String(id)),
  save: (id) => ipcRenderer.invoke("quick:save", String(id)),
  edit: (id) => ipcRenderer.send("quick:edit", String(id)),
  dismiss: (id) => ipcRenderer.send("quick:dismiss", String(id)),
});
