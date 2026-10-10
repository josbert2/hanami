// The capture editor's bridge: the screenshot it opened with, and copy / save / close handled by the main process.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("captureEditor", {
  image: () => ipcRenderer.invoke("capture:image"),
  copy: (dataUrl) => ipcRenderer.invoke("capture:copy", String(dataUrl)),
  save: (dataUrl) => ipcRenderer.invoke("capture:save", String(dataUrl)),
  close: () => ipcRenderer.send("capture:close"),
});
