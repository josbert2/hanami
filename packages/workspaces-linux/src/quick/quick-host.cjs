// The capture cards in their own Electron process on X11 (XWayland). Under GNOME Wayland an app can't choose where its
// windows go, so the cards wouldn't stay in the bottom-left corner; through XWayland they can. The main process starts
// this one with --ozone-platform=x11 and talks to it over stdin/stdout, one JSON line per message:
//   in:  { "add": { "id", "path", "thumbnail" } }
//   out: { "edit": "<path>" }  (the editor lives in the main process)
// It quits when the main process closes its stdin.
const { app, BrowserWindow, clipboard, dialog, ipcMain, nativeImage, screen } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const readline = require("node:readline");

const CARD_WIDTH_PX = Number(process.env.QUICK_CARD_WIDTH_PX) || 248;
const CARD_HEIGHT_PX = Number(process.env.QUICK_CARD_HEIGHT_PX) || 156;
const PADDING_PX = Number(process.env.QUICK_PADDING_PX) || 12;
const CAPTURE_FOLDER = path.join(app.getPath("pictures"), "Capturas");

// Its own profile: two Electron processes can't share one.
app.setPath("userData", path.join(app.getPath("userData"), "quick-host"));
app.commandLine.appendSwitch("ozone-platform", "x11");

const captures = new Map();
let window = null;
let ready = null;

const ensureWindow = () => {
  if (window && !window.isDestroyed()) return ready;
  window = new BrowserWindow({
    width: CARD_WIDTH_PX + PADDING_PX * 2,
    height: CARD_HEIGHT_PX + PADDING_PX * 2,
    frame: false,
    transparent: true,
    backgroundColor: "#00000000",
    hasShadow: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    focusable: false,
    show: false,
    type: "toolbar",
    title: "Capturas · Workspaces",
    webPreferences: { preload: path.join(__dirname, "quick-preload.cjs"), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  window.setAlwaysOnTop(true, "floating");
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event) => event.preventDefault());
  window.on("closed", () => {
    window = null;
    captures.clear();
  });
  const current = window;
  ready = current.loadFile(path.join(__dirname, "quick.html")).then(() => current);
  return ready;
};

const isCards = (event) => Boolean(window && !window.isDestroyed() && event.sender === window.webContents);
ipcMain.on("quick:layout", (event, contentHeight) => {
  if (!isCards(event)) return;
  if (!(contentHeight > 0)) return window.hide();
  const { workArea } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  const width = CARD_WIDTH_PX + PADDING_PX * 2;
  const height = Math.min(workArea.height, Math.ceil(contentHeight));
  window.setBounds({ x: workArea.x, y: workArea.y + workArea.height - height, width, height });
  if (!window.isVisible()) window.showInactive();
});
ipcMain.handle("quick:copy", (event, id) => {
  const imagePath = isCards(event) ? captures.get(String(id)) : null;
  const image = imagePath ? nativeImage.createFromPath(imagePath) : null;
  if (!image || image.isEmpty()) return { ok: false };
  clipboard.writeImage(image);
  return { ok: true };
});
ipcMain.handle("quick:save", async (event, id) => {
  const imagePath = isCards(event) ? captures.get(String(id)) : null;
  if (!imagePath) return { ok: false };
  fs.mkdirSync(CAPTURE_FOLDER, { recursive: true });
  const stamp = new Date().toISOString().slice(0, 19).replace("T", " ").replace(/:/g, ".");
  const { canceled, filePath } = await dialog.showSaveDialog({ defaultPath: path.join(CAPTURE_FOLDER, `Captura ${stamp}.png`), filters: [{ name: "PNG", extensions: ["png"] }] });
  if (canceled || !filePath) return { ok: false };
  fs.writeFileSync(filePath, nativeImage.createFromPath(imagePath).toPNG());
  return { ok: true };
});
ipcMain.on("quick:edit", (event, id) => {
  const imagePath = isCards(event) ? captures.get(String(id)) : null;
  if (imagePath && process.stdout.writable) process.stdout.write(`${JSON.stringify({ edit: imagePath })}\n`);
});
ipcMain.on("quick:dismiss", (event, id) => {
  if (isCards(event)) captures.delete(String(id));
});

// If the main process is gone, writing "edit" back fails with EPIPE; without a listener Electron shows its
// "A JavaScript error occurred in the main process" dialog. With nobody left to talk to, the host just quits.
process.stdout.on("error", () => app.quit());
process.stdin.on("error", () => app.quit());

app.on("window-all-closed", () => {});
app.whenReady().then(() => {
  const lines = readline.createInterface({ input: process.stdin });
  lines.on("line", async (line) => {
    let message;
    try {
      message = JSON.parse(line);
    } catch {
      return;
    }
    if (!message?.add) return;
    const { id, path: imagePath, thumbnail } = message.add;
    captures.set(String(id), imagePath);
    const current = await ensureWindow();
    current.webContents.send("quick:add", { id: String(id), thumbnail });
  });
  lines.on("close", () => app.quit());
});
