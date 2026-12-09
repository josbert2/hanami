// Workspaces Next as a Linux desktop app. Chromium (not WebKitGTK like the Tauri app) so the UI runs as fast as in
// the browser. The window has no native frame: Workspaces Next draws its own controls and drag regions when it sees
// `window.workspacesDesktop` (src/preload.cjs). The backend (:4360) and the UI (:5180) are the systemd user services;
// if they're down the app starts them, and it never stops them.
const { app, BrowserWindow, Menu, Tray, clipboard, dialog, globalShortcut, ipcMain, nativeImage, screen, shell } = require("electron");
const { execFile, execFileSync, spawn } = require("node:child_process");
const fs = require("node:fs");
const net = require("node:net");
const path = require("node:path");

// The packaged binary always runs this file (it ignores a script path in argv), so the X11 capture-card process is
// this same app started with --quick-host: it becomes src/quick/quick-host.cjs before taking the single-instance lock.
const QUICK_HOST_ARG = "--quick-host";
if (process.argv.includes(QUICK_HOST_ARG)) {
  require("./quick/quick-host.cjs");
  return;
}

// A pipe whose reader went away (a child process, or stdout when launched from the dock) fails async writes with
// EPIPE. Each stream we own has its own listener; this catches any we missed so it never becomes Electron's
// "A JavaScript error occurred in the main process" dialog. Anything else still shows it.
process.on("uncaughtException", (error) => {
  if (error?.code === "EPIPE") return;
  console.error(error);
  dialog.showErrorBox("A JavaScript error occurred in the main process", `Uncaught Exception:\n${error?.stack ?? error}`);
});

const UI_URL = "http://localhost:5180/";
const UI_ORIGINS = new Set(["http://localhost:5180", "http://127.0.0.1:5180"]);
const IS_MAC = process.platform === "darwin";
const IS_WINDOWS = process.platform === "win32";
// On Linux these are systemd user units; macOS has no systemd, so the app runs the same scripts from the repo itself.
const SERVICES = [
  { unit: "lens-workspaces", port: 4360, script: path.join("packages", "workspaces", "server.mjs") },
  { unit: "workspaces-next", port: 5180, script: path.join("packages", "workspaces-next", "scripts", "serve-app.mjs") },
];
const NODE_CANDIDATES = [
  path.join(app.getPath("home"), ".local", "node", "bin", "node"),
  "/opt/homebrew/bin/node",
  "/usr/local/bin/node",
  path.join(app.getPath("home"), ".volta", "bin", "node"),
];
const SERVICE_LOG_DIR = path.join(app.getPath("home"), "Library", "Logs", "Workspaces");
const TOGGLE_SHORTCUT = "Control+Alt+W";
// GNOME on Wayland doesn't hand global shortcuts to apps (no GlobalShortcuts portal before GNOME 48), so
// scripts/install-desktop.sh binds the same keys in GNOME to `workspaces-lens --toggle`, which lands in second-instance.
const TOGGLE_ARG = "--toggle";
// GNOME saves Impr Pant captures here (the folder's name follows the system language); KDE's Spectacle and Windows
// (Win+Impr Pant, Recortes) use "Screenshots" unless they were told otherwise, which screenshotFolders() reads.
const SCREENSHOT_FOLDER_NAMES = ["Capturas de pantalla", "Screenshots"];
const SCREENSHOT_EXTENSIONS = [".png", ".jpg", ".jpeg"];
// macOS saves captures to the Desktop (or `defaults write com.apple.screencapture location`) next to everything else,
// so only files named like the system names its captures count there.
const MAC_SCREENSHOT_PREFIXES = ["Captura de pantalla", "Screenshot", "Bildschirmfoto", "Capture d’écran", "Schermata"];
const SPECTACLE_CONFIG = path.join(app.getPath("home"), ".config", "spectaclerc");
// Windows' known folder for screenshots (it moves with OneDrive or by hand).
const WINDOWS_SCREENSHOTS_KEY = "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\User Shell Folders";
const WINDOWS_SCREENSHOTS_VALUE = "{B7BEDE81-DF94-4682-A7D8-57A52620B86F}";
// A screenshots folder that doesn't exist yet (Windows makes it with the first capture) is looked for again this often.
const SCREENSHOT_FOLDER_RETRY_MS = 30_000;
const SCREENSHOT_SETTLE_MS = 400;
const SETTINGS_FILE = path.join(app.getPath("userData"), "settings.json");
const CAPTURE_FOLDER = path.join(app.getPath("pictures"), "Capturas");
// The capture cards (src/quick): same size as Captura's, inside a window padded by QUICK_PADDING_PX on every side.
const QUICK_CARD_WIDTH_PX = 248;
const QUICK_CARD_HEIGHT_PX = 156;
const QUICK_PADDING_PX = 12;
const EDITOR_SCREEN_SHARE = 0.86;
const EDITOR_BAR_PX = 52;
const EDITOR_PADDING_PX = 48;
// Wide enough for the whole toolbar (tools, colors, widths, undo, Guardar and Copiar).
const EDITOR_MIN_WIDTH_PX = 980;
const UPDATE_CHECK_MS = 6 * 60 * 60 * 1000;
const STARTUP_TIMEOUT_MS = 90_000;
const PORT_POLL_MS = 400;
const BACKGROUND = "#1a1a1a";
const CRASH_RELOADS = 3;
const CRASH_WINDOW_MS = 60_000;
const UNRESPONSIVE_RELOAD_MS = 20_000;
const ICON = path.join(__dirname, "..", "icons", "icon.png");
const TRAY_ICON = path.join(__dirname, "..", "icons", "tray.png");
const STATE_FILE = path.join(app.getPath("userData"), "window-state.json");
const DEFAULT_BOUNDS = { width: 1440, height: 920 };
// A window this close to the work area counts as maximized, and restoring one that big steps down to this share of it.
const FILL_TOLERANCE_PX = 16;
const RESTORED_SHARE = 0.8;
const UNMAXIMIZE_SETTLE_MS = 150;

app.setName("Workspaces");
if (process.platform === "linux") {
  // Before ready, so the window's WM class / app_id matches the launcher (StartupWMClass) and the dock groups it.
  app.commandLine.appendSwitch("class", "workspaces-lens");
  // Native Wayland (sharp text, fractional scaling) and the portal for global shortcuts under Wayland.
  app.commandLine.appendSwitch("ozone-platform-hint", "auto");
  app.commandLine.appendSwitch("enable-features", "GlobalShortcutsPortal");
}
app.commandLine.appendSwitch("enable-gpu-rasterization");
app.commandLine.appendSwitch("enable-zero-copy");
// WORKSPACES_DEBUG_PORT=9333: DevTools protocol on localhost, to profile the UI from a script.
if (process.env.WORKSPACES_DEBUG_PORT) app.commandLine.appendSwitch("remote-debugging-port", process.env.WORKSPACES_DEBUG_PORT);

if (!app.requestSingleInstanceLock()) {
  app.quit();
  return;
}

let mainWindow = null;
let tray = null;
let isQuitting = false;

// ── Window state ───────────────────────────────────────────────────────────────────────────────────────────────────
const readState = () => {
  try {
    return JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
  } catch {
    return {};
  }
};

// A saved position only counts if it still lands on a connected display (an external monitor may be gone).
const isOnSomeDisplay = (bounds) =>
  screen.getAllDisplays().some(({ workArea }) => bounds.x < workArea.x + workArea.width && bounds.x + bounds.width > workArea.x && bounds.y < workArea.y + workArea.height && bounds.y + bounds.height > workArea.y);

// GNOME on Wayland doesn't always flag a frameless window as maximized, and a window saved at full size restores to
// full size: either way the maximize button looked dead. Filling the work area is treated as maximized.
const fillsWorkArea = (bounds) => {
  const { workArea } = screen.getDisplayMatching(bounds);
  return bounds.width >= workArea.width - FILL_TOLERANCE_PX && bounds.height >= workArea.height - FILL_TOLERANCE_PX;
};
const isEffectivelyMaximized = (window) => window.isMaximized() || fillsWorkArea(window.getBounds());
const roomyBoundsNear = (bounds) => {
  const { workArea } = screen.getDisplayMatching(bounds);
  const width = Math.round(workArea.width * RESTORED_SHARE);
  const height = Math.round(workArea.height * RESTORED_SHARE);
  return { x: workArea.x + Math.round((workArea.width - width) / 2), y: workArea.y + Math.round((workArea.height - height) / 2), width, height };
};

const saveState = () => {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const isMaximized = isEffectivelyMaximized(mainWindow);
  const previous = readState().bounds;
  const normalBounds = isMaximized ? (previous && !fillsWorkArea(previous) ? previous : roomyBoundsNear(mainWindow.getBounds())) : mainWindow.getBounds();
  const state = { bounds: normalBounds, isMaximized };
  try {
    fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
    fs.writeFileSync(STATE_FILE, JSON.stringify(state));
  } catch {}
};

// ── Services ───────────────────────────────────────────────────────────────────────────────────────────────────────
const isUp = (port) =>
  new Promise((resolve) => {
    const socket = net.connect({ host: "127.0.0.1", port });
    const done = (result) => {
      socket.destroy();
      resolve(result);
    };
    socket.setTimeout(400, () => done(false));
    socket.once("connect", () => done(true));
    socket.once("error", () => done(false));
  });

// ── macOS: the services run as children of the app ─────────────────────────────────────────────────────────────────
const isRepoDir = (folder) => Boolean(folder) && SERVICES.every((service) => fs.existsSync(path.join(folder, service.script)));

const findRepoDir = async () => {
  const candidates = [process.env.WORKSPACES_REPO, readSettings().repoDir, app.isPackaged ? null : path.resolve(__dirname, "..", "..", ".."), path.join(app.getPath("home"), "react-scan-lens")];
  const found = candidates.find(isRepoDir);
  if (found) return found;
  const { canceled, filePaths } = await dialog.showOpenDialog({ title: "¿Dónde está el repo react-scan-lens?", properties: ["openDirectory"] });
  if (canceled || !isRepoDir(filePaths[0])) return null;
  writeSettings({ repoDir: filePaths[0] });
  return filePaths[0];
};

// Opened from Finder the app gets launchd's bare PATH; the login shell's PATH is what finds node, claude, git, pnpm.
let loginShellPath = null;
const servicePath = () => {
  if (loginShellPath === null) {
    try {
      loginShellPath = execFileSync(process.env.SHELL || "/bin/zsh", ["-ilc", "printf %s \"$PATH\""], { encoding: "utf8", timeout: 5000 }).trim();
    } catch {
      loginShellPath = "";
    }
  }
  const extra = [...NODE_CANDIDATES.map((candidate) => path.dirname(candidate)), path.join(app.getPath("home"), ".local", "bin")];
  return [loginShellPath, process.env.PATH, ...extra].filter(Boolean).join(":");
};

const findNode = (searchPath) =>
  [readSettings().nodePath, ...searchPath.split(":").map((folder) => path.join(folder, "node")), ...NODE_CANDIDATES].find((candidate) => candidate && fs.existsSync(candidate)) ?? null;

const startedServices = [];
const startServicesHere = async (units) => {
  const repoDir = await findRepoDir();
  if (!repoDir) return;
  const searchPath = servicePath();
  const node = findNode(searchPath);
  if (!node) {
    dialog.showErrorBox("Hanami", "No encontré Node (>= 22). Instálalo o pon su ruta en nodePath de " + SETTINGS_FILE);
    return;
  }
  fs.mkdirSync(SERVICE_LOG_DIR, { recursive: true });
  for (const service of SERVICES.filter((candidate) => units.includes(candidate.unit))) {
    const log = fs.openSync(path.join(SERVICE_LOG_DIR, `${service.unit}.log`), "a");
    // Its own process group, so quitting also stops what it spawned (vite preview and the build watch).
    const child = spawn(node, [path.join(repoDir, service.script)], { cwd: repoDir, detached: true, stdio: ["ignore", log, log], env: { ...process.env, PATH: searchPath } });
    fs.closeSync(log);
    child.on("error", () => {});
    startedServices.push(child);
  }
};
// ── Windows: the services run inside WSL ───────────────────────────────────────────────────────────────────────────
// The repo lives in WSL (wslRepoDir in settings.json, ~/react-scan-lens by default) and runs with WSL's Node: a login,
// interactive bash so nvm or fnm put it on the PATH. WSL forwards localhost, so the window sees :4360 and :5180.
// `setsid` gives each server its own process group, saved in a pid file so quitting can stop it and what it spawned.
const startedInWsl = [];
const wslPidFile = (unit) => `/tmp/workspaces-${unit}.pid`;
const wslBash = (script) => spawn("wsl.exe", ["-e", "bash", "-lic", script], { windowsHide: true, stdio: "ignore" });
const startServicesInWsl = (units) => {
  const repoDir = readSettings().wslRepoDir || "~/react-scan-lens";
  for (const service of SERVICES.filter((candidate) => units.includes(candidate.unit))) {
    const script = service.script.split(path.sep).join("/");
    const child = wslBash(`cd ${repoDir} && setsid node ${script} > /tmp/workspaces-${service.unit}.log 2>&1 & echo $! > ${wslPidFile(service.unit)}; wait`);
    child.on("error", () => dialog.showErrorBox("Hanami", "No pude abrir WSL. Instálalo con «wsl --install» y deja el repo en " + repoDir + " (o pon wslRepoDir en " + SETTINGS_FILE + ")."));
    startedInWsl.push({ unit: service.unit, child });
  }
};
const stopStartedInWsl = () => {
  for (const { unit, child } of startedInWsl.splice(0)) {
    const pid = wslPidFile(unit);
    try {
      execFileSync("wsl.exe", ["-e", "bash", "-c", `[ -f ${pid} ] && kill -TERM -- -$(cat ${pid}) 2>/dev/null; rm -f ${pid}`], { windowsHide: true, timeout: 5000 });
    } catch {}
    child.kill();
  }
};

// Only what the app started is stopped; services that were already running are left alone.
const stopStartedServices = () => {
  if (IS_WINDOWS) return stopStartedInWsl();
  for (const child of startedServices.splice(0)) {
    try {
      process.kill(-child.pid, "SIGTERM");
    } catch {}
  }
};

const ensureServices = async () => {
  const down = [];
  for (const service of SERVICES) if (!(await isUp(service.port))) down.push(service.unit);
  if (down.length && IS_MAC) await startServicesHere(down);
  else if (down.length && IS_WINDOWS) startServicesInWsl(down);
  else if (down.length) execFile("systemctl", ["--user", "start", ...down], () => {});
  const startedAt = Date.now();
  while (Date.now() - startedAt < STARTUP_TIMEOUT_MS) {
    const states = await Promise.all(SERVICES.map((service) => isUp(service.port)));
    if (states.every(Boolean)) return true;
    await new Promise((resolve) => setTimeout(resolve, PORT_POLL_MS));
  }
  return false;
};

// ── Window ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const isWorkspacesUrl = (url) => {
  try {
    return UI_ORIGINS.has(new URL(url).origin);
  } catch {
    return false;
  }
};

const loadingPage = (message) => `data:text/html;charset=utf-8,${encodeURIComponent(`<!doctype html><meta charset="utf-8">
<style>
  html,body{margin:0;height:100%;background:${BACKGROUND};color:#a3a3a3;font:500 13px Inter,system-ui,sans-serif}
  body{display:grid;place-items:center;-webkit-app-region:drag;user-select:none}
  .box{display:grid;justify-items:center;gap:14px}
  .ring{width:22px;height:22px;border-radius:50%;border:2px solid #2e2e2e;border-top-color:#ededed;animation:spin .8s linear infinite}
  @keyframes spin{to{transform:rotate(360deg)}}
</style><div class="box"><div class="ring"></div><div>${message}</div></div>`)}`;

const sendWindowState = () => {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.webContents.send("window-state", { isMaximized: isEffectivelyMaximized(mainWindow), isFullScreen: mainWindow.isFullScreen(), isFocused: mainWindow.isFocused() });
};

const showMain = () => {
  if (!mainWindow) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
};

const toggleMain = () => {
  if (!mainWindow) return;
  if (mainWindow.isVisible() && mainWindow.isFocused() && !mainWindow.isMinimized()) mainWindow.hide();
  else showMain();
};

const createWindow = () => {
  const saved = readState();
  const savedBounds = saved.bounds && isOnSomeDisplay(saved.bounds) ? saved.bounds : null;
  // Saved at full size but not flagged maximized: open maximized over a smaller normal size, so restore does something.
  const opensMaximized = Boolean(saved.isMaximized || (savedBounds && fillsWorkArea(savedBounds)));
  const bounds = savedBounds && !fillsWorkArea(savedBounds) ? savedBounds : savedBounds ? roomyBoundsNear(savedBounds) : DEFAULT_BOUNDS;
  mainWindow = new BrowserWindow({
    ...bounds,
    minWidth: 900,
    minHeight: 600,
    frame: false,
    show: false,
    title: "Hanami",
    icon: ICON,
    backgroundColor: BACKGROUND,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true,
      // Hidden in the tray, timers and frames slow down; live events still arrive and the dock badge still updates.
      backgroundThrottling: true,
    },
  });
  if (opensMaximized) mainWindow.maximize();
  mainWindow.once("ready-to-show", showMain);

  // Inside the window only Workspaces navigates; any other link opens in the default browser.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (!isWorkspacesUrl(url)) void shell.openExternal(url);
    return { action: "deny" };
  });
  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (isWorkspacesUrl(url) || url.startsWith("data:")) return;
    event.preventDefault();
    void shell.openExternal(url);
  });
  // The UI asks for notifications and the mic (dictation); it's our own local app.
  mainWindow.webContents.session.setPermissionRequestHandler((webContents, _permission, callback) => callback(isWorkspacesUrl(webContents.getURL())));

  // Zoom (Ctrl +/-/0), reload (Ctrl+R / F5) and devtools (F12 / Ctrl+Shift+I), since there's no menu bar.
  mainWindow.webContents.on("before-input-event", (event, input) => {
    if (input.type !== "keyDown") return;
    const contents = mainWindow.webContents;
    const isCtrl = input.control || input.meta;
    if (input.key === "F12" || (isCtrl && input.shift && input.key.toLowerCase() === "i")) contents.toggleDevTools();
    else if (input.key === "F5" || (isCtrl && !input.shift && input.key.toLowerCase() === "r")) contents.reload();
    else if (isCtrl && (input.key === "=" || input.key === "+")) contents.setZoomLevel(contents.getZoomLevel() + 0.5);
    else if (isCtrl && input.key === "-") contents.setZoomLevel(contents.getZoomLevel() - 0.5);
    else if (isCtrl && input.key === "0") contents.setZoomLevel(0);
    else if (input.key === "F11") mainWindow.setFullScreen(!mainWindow.isFullScreen());
    else return;
    event.preventDefault();
  });

  // Back in the window: the dock stops asking for attention (the count stays until the UI clears it).
  mainWindow.on("focus", () => mainWindow.flashFrame(false));
  for (const event of ["maximize", "unmaximize", "enter-full-screen", "leave-full-screen", "focus", "blur"]) mainWindow.on(event, sendWindowState);
  for (const event of ["resize", "move"]) mainWindow.on(event, () => {
    clearTimeout(mainWindow.saveTimer);
    mainWindow.saveTimer = setTimeout(saveState, 400);
  });
  mainWindow.webContents.on("did-finish-load", sendWindowState);
  // If the page crashes or runs out of memory it reloads by itself; a page that keeps crashing stops after a few tries
  // and says so, instead of looping.
  const crashTimes = [];
  mainWindow.webContents.on("render-process-gone", (_event, details) => {
    if (details.reason === "clean-exit" || !mainWindow) return;
    const now = Date.now();
    while (crashTimes.length && now - crashTimes[0] > CRASH_WINDOW_MS) crashTimes.shift();
    crashTimes.push(now);
    const message = crashTimes.length > CRASH_RELOADS ? `Hanami se cerró ${crashTimes.length} veces seguidas (${details.reason}). Recarga con Ctrl+R.` : null;
    void mainWindow.loadURL(message ? loadingPage(message) : UI_URL);
  });
  // A page stuck for a while (a frozen loop) gets reloaded once it has been unresponsive for UNRESPONSIVE_RELOAD_MS.
  let unresponsiveTimer = null;
  mainWindow.on("unresponsive", () => {
    unresponsiveTimer ??= setTimeout(() => mainWindow?.webContents.reload(), UNRESPONSIVE_RELOAD_MS);
  });
  mainWindow.on("responsive", () => {
    clearTimeout(unresponsiveTimer);
    unresponsiveTimer = null;
  });
  // WORKSPACES_SHOT=<file.png>: saves a capture of the loaded UI (to check the title bar without a browser).
  if (process.env.WORKSPACES_SHOT) {
    mainWindow.webContents.on("did-finish-load", () => {
      if (!isWorkspacesUrl(mainWindow.webContents.getURL())) return;
      setTimeout(() => void mainWindow.webContents.executeJavaScript("[typeof window.workspacesDesktop, document.documentElement.className, !!document.querySelector('.window-controls')].join(' | ')").then((info) => console.log('[shot]', info)).then(() => mainWindow.webContents.capturePage()).then((image) => fs.writeFileSync(process.env.WORKSPACES_SHOT, image.toPNG())), 5000);
    });
  }

  // Closing keeps Workspaces in the tray (runs keep going); "Salir" quits for real. Without a tray it just closes.
  mainWindow.on("close", (event) => {
    saveState();
    if (isQuitting || !tray) return;
    event.preventDefault();
    mainWindow.hide();
  });
  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  void mainWindow.loadURL(loadingPage("Abriendo Hanami…"));
  void ensureServices().then((isReady) => {
    if (!mainWindow) return;
    void mainWindow.loadURL(isReady ? UI_URL : loadingPage("No respondieron los servicios lens-workspaces / workspaces-next."));
    if (!isReady) setTimeout(() => mainWindow && void ensureServices().then((ok) => ok && mainWindow?.loadURL(UI_URL)), 2000);
  });
};

const buildTray = () => {
  try {
    const trayIcon = nativeImage.createFromPath(TRAY_ICON);
    tray = new Tray(IS_MAC ? trayImageOf(trayIcon) : trayIcon);
  } catch {
    tray = null;
    return;
  }
  tray.setToolTip("Hanami");
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: "Mostrar Hanami", click: showMain },
      {
        label: "Editar la última captura",
        click: () => {
          const latest = latestScreenshot();
          if (latest) openEditor(latest);
        },
      },
      { label: "Mostrar cada captura", type: "checkbox", checked: isEditingCaptures(), click: (item) => writeSettings({ editCaptures: item.checked }) },
      { label: "Recargar", click: () => mainWindow?.webContents.reload() },
      { type: "separator" },
      {
        label: "Salir",
        click: () => {
          isQuitting = true;
          app.quit();
        },
      },
    ]),
  );
  tray.on("click", showMain);
};

// ── IPC from the custom title bar ──────────────────────────────────────────────────────────────────────────────────
const fromSender = (event) => BrowserWindow.fromWebContents(event.sender);
ipcMain.on("window:minimize", (event) => fromSender(event)?.minimize());
ipcMain.on("window:toggle-maximize", (event) => {
  const window = fromSender(event);
  if (!window) return;
  if (window.isFullScreen()) window.setFullScreen(false);
  else if (isEffectivelyMaximized(window)) {
    window.unmaximize();
    // Not flagged maximized (or its normal size is the whole screen): unmaximize alone changes nothing. The compositor
    // answers asynchronously, so the size is checked once it has settled.
    setTimeout(() => {
      if (!window.isDestroyed() && fillsWorkArea(window.getBounds())) window.setBounds(roomyBoundsNear(window.getBounds()));
      sendWindowState();
    }, UNMAXIMIZE_SETTLE_MS);
  } else window.maximize();
});
ipcMain.on("window:close", (event) => fromSender(event)?.close());
ipcMain.on("window:show", showMain);
ipcMain.on("window:quit", () => {
  isQuitting = true;
  app.quit();
});
// Mochi is drawn with room around it for the tab; on the panel it would look tiny, so it's cut to what's drawn
// (alpha > 0) and scaled up to fill the tray slot.
// The macOS menu bar is 22 pt tall and scales the image itself; anything bigger overflows it.
const TRAY_PX = IS_MAC ? 18 : 64;
const trayImageOf = (image) => {
  const { width, height } = image.getSize();
  const pixels = image.toBitmap();
  let left = width, top = height, right = -1, bottom = -1;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (pixels[(y * width + x) * 4 + 3] > 16) {
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
  if (right < 0) return image.resize({ width: TRAY_PX, height: TRAY_PX, quality: "best" });
  const side = Math.max(right - left + 1, bottom - top + 1);
  const x = Math.max(0, Math.min(width - side, Math.round((left + right + 1 - side) / 2)));
  const y = Math.max(0, Math.min(height - side, Math.round((top + bottom + 1 - side) / 2)));
  return image.crop({ x, y, width: Math.min(side, width), height: Math.min(side, height) }).resize({ width: TRAY_PX, height: TRAY_PX, quality: "best" });
};

// What's waiting for you, from the UI: a count on the dock icon (Unity LauncherEntry, which Ubuntu Dock and Dash to
// Dock read through the launcher named in package.json's desktopName), the urgent hint while Claude asks for permission
// or a reply and you're elsewhere, and Mochi in that mood on the tray.
ipcMain.on("window:attention", (event, attention) => {
  const window = fromSender(event);
  if (!window || typeof attention !== "object" || attention === null) return;
  const count = Math.max(0, Math.floor(Number(attention.count) || 0));
  const isUrgent = Boolean(attention.isUrgent);
  app.setBadgeCount(count);
  if (isUrgent && !window.isFocused()) window.flashFrame(true);
  if (!isUrgent) window.flashFrame(false);
  if (tray) {
    if (typeof attention.icon === "string" && attention.icon.startsWith("data:image/")) {
      const image = nativeImage.createFromDataURL(attention.icon);
      if (!image.isEmpty()) tray.setImage(trayImageOf(image));
    }
    tray.setToolTip(typeof attention.title === "string" && attention.title ? attention.title : "Hanami");
  }
});

ipcMain.handle("window:get-state", (event) => {
  const window = fromSender(event);
  return { isMaximized: Boolean(window && isEffectivelyMaximized(window)), isFullScreen: Boolean(window?.isFullScreen()), isFocused: Boolean(window?.isFocused()) };
});

app.on("second-instance", (_event, argv) => (argv.includes(TOGGLE_ARG) ? toggleMain() : showMain()));
app.on("before-quit", () => {
  isQuitting = true;
  saveState();
});
app.on("will-quit", () => {
  globalShortcut.unregisterAll();
  stopStartedServices();
});
// Clicking the Dock icon brings back a window that was closed to the menu bar.
app.on("activate", showMain);

// ── Capture ───────────────────────────────────────────────────────────────────────────────────────────────────────
// The system's own screenshot tool (GNOME's Impr Pant, KDE's Spectacle, Windows' Win+Impr Pant or Recortes) saves the
// capture in Pictures; the app watches that folder and opens every new one in the editor, to draw on, copy and save.
// GNOME on Wayland lets no app look at the screen by itself, and its portal proved unreliable, so the native tool takes
// the picture and Workspaces only edits it.
const editors = new Map();

const readSettings = () => {
  try {
    return JSON.parse(fs.readFileSync(SETTINGS_FILE, "utf8"));
  } catch {
    return {};
  }
};
const writeSettings = (changes) => {
  try {
    fs.writeFileSync(SETTINGS_FILE, JSON.stringify({ ...readSettings(), ...changes }));
  } catch {}
};
const isEditingCaptures = () => readSettings().editCaptures !== false;

const isScreenshotFile = (name) =>
  SCREENSHOT_EXTENSIONS.some((extension) => name.toLowerCase().endsWith(extension)) && (!IS_MAC || MAC_SCREENSHOT_PREFIXES.some((prefix) => name.normalize("NFC").startsWith(prefix)));

// Where Spectacle saves, when it was set in its options (Plasma 5 saved straight into Pictures by default).
const spectacleFolder = () => {
  try {
    const match = fs.readFileSync(SPECTACLE_CONFIG, "utf8").match(/^(?:imageSaveLocation|defaultSaveLocation)=(.+)$/m);
    return match ? decodeURIComponent(match[1].trim().replace(/^file:\/\//, "")).replace(/\/$/, "") : null;
  } catch {
    return null;
  }
};

const windowsFolder = () => {
  try {
    const output = execFileSync("reg", ["query", WINDOWS_SCREENSHOTS_KEY, "/v", WINDOWS_SCREENSHOTS_VALUE], { encoding: "utf8", windowsHide: true });
    const value = output.match(/REG_(?:EXPAND_)?SZ\s+(.+)/)?.[1]?.trim();
    return value ? value.replace(/%([^%]+)%/g, (whole, name) => process.env[name] ?? whole) : null;
  } catch {
    return null;
  }
};

const macFolder = () => {
  try {
    const location = execFileSync("defaults", ["read", "com.apple.screencapture", "location"], { encoding: "utf8" }).trim();
    return location ? location.replace(/^~(?=\/|$)/, app.getPath("home")) : app.getPath("desktop");
  } catch {
    return app.getPath("desktop");
  }
};

const isKde = () => /kde/i.test(process.env.XDG_CURRENT_DESKTOP ?? "");

// Every folder the system's own screenshot tool may save into, most specific first; only the existing ones count.
const screenshotFolders = () => {
  if (IS_MAC) return [macFolder()].filter((folder) => fs.existsSync(folder));
  const pictures = app.getPath("pictures");
  const candidates = [
    process.platform === "win32" ? windowsFolder() : null,
    isKde() ? spectacleFolder() : null,
    ...SCREENSHOT_FOLDER_NAMES.map((name) => path.join(pictures, name)),
    isKde() ? pictures : null,
  ].filter(Boolean);
  const existing = [...new Set(candidates.map((folder) => path.resolve(folder)))].filter((folder) => fs.existsSync(folder));
  // Plasma 5 without settings saves into Pictures itself: watched only when no Screenshots folder is there.
  return existing.length > 1 && existing.at(-1) === path.resolve(pictures) ? existing.slice(0, -1) : existing;
};

const latestScreenshot = () =>
  screenshotFolders()
    .flatMap((folder) => fs.readdirSync(folder).filter(isScreenshotFile).map((name) => path.join(folder, name)))
    .map((file) => ({ file, at: fs.statSync(file).mtimeMs }))
    .sort((first, second) => second.at - first.at)[0]?.file ?? null;

const openEditor = (imagePath) => {
  // One editor per capture, however many times the folder reports it.
  for (const [contentsId, opened] of editors) {
    if (opened.imagePath !== imagePath) continue;
    const window = BrowserWindow.getAllWindows().find((candidate) => !candidate.isDestroyed() && candidate.webContents.id === contentsId);
    if (window) return window.focus();
  }
  const image = nativeImage.createFromPath(imagePath);
  if (image.isEmpty()) return;
  const { width: imageWidth, height: imageHeight } = image.getSize();
  const { workArea } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  const maxWidth = Math.round(workArea.width * EDITOR_SCREEN_SHARE);
  const maxHeight = Math.round(workArea.height * EDITOR_SCREEN_SHARE);
  const fit = Math.min(1, (maxWidth - EDITOR_PADDING_PX) / imageWidth, (maxHeight - EDITOR_BAR_PX - EDITOR_PADDING_PX) / imageHeight);
  const width = Math.min(maxWidth, Math.max(EDITOR_MIN_WIDTH_PX, Math.round(imageWidth * fit + EDITOR_PADDING_PX)));
  const height = Math.min(maxHeight, Math.max(420, Math.round(imageHeight * fit + EDITOR_BAR_PX + EDITOR_PADDING_PX)));
  const editor = new BrowserWindow({
    width,
    height,
    x: workArea.x + Math.round((workArea.width - width) / 2),
    y: workArea.y + Math.round((workArea.height - height) / 2),
    frame: false,
    title: "Captura · Hanami",
    icon: ICON,
    backgroundColor: "#141414",
    show: false,
    webPreferences: { preload: path.join(__dirname, "editor", "editor-preload.cjs"), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  // Kept apart: once the window is closed its webContents can't be read any more.
  const contentsId = editor.webContents.id;
  editors.set(contentsId, { imagePath, dataUrl: image.toDataURL() });
  editor.once("ready-to-show", () => {
    editor.show();
    editor.focus();
  });
  editor.on("closed", () => editors.delete(contentsId));
  editor.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  editor.webContents.on("will-navigate", (event) => event.preventDefault());
  void editor.loadFile(path.join(__dirname, "editor", "editor.html"));
};

// ── Capture cards ─────────────────────────────────────────────────────────────────────────────────────────────────
// Like Captura's quick access: each new capture shows up as a small card in the bottom-left corner (src/quick), with
// Copiar / Guardar / Editar; the editor only opens when asked. One transparent window holds the stack and is sized to it.
let quickWindow = null;
let quickWindowReady = null;
let nextQuickId = 0;
const quickCaptures = new Map();

const ensureQuickWindow = () => {
  if (quickWindow && !quickWindow.isDestroyed()) return quickWindowReady;
  quickWindow = new BrowserWindow({
    width: QUICK_CARD_WIDTH_PX + QUICK_PADDING_PX * 2,
    height: QUICK_CARD_HEIGHT_PX + QUICK_PADDING_PX * 2,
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
    show: false,
    title: "Capturas · Hanami",
    icon: ICON,
    webPreferences: { preload: path.join(__dirname, "quick", "quick-preload.cjs"), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  quickWindow.setAlwaysOnTop(true, "floating");
  quickWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  quickWindow.webContents.on("will-navigate", (event) => event.preventDefault());
  quickWindow.on("closed", () => {
    quickWindow = null;
    quickCaptures.clear();
  });
  const window = quickWindow;
  quickWindowReady = window.loadFile(path.join(__dirname, "quick", "quick.html")).then(() => window);
  return quickWindowReady;
};

// Under Wayland the cards run in their own X11 process (src/quick/quick-host.cjs): only there can a window be put in the
// corner. It's started on the first capture and asks back here when a card wants the editor.
const isWayland = () => process.platform === "linux" && Boolean(process.env.WAYLAND_DISPLAY);
let quickHost = null;
const ensureQuickHost = () => {
  if (quickHost && quickHost.exitCode === null) return quickHost;
  const entry = app.isPackaged ? QUICK_HOST_ARG : path.join(__dirname, "quick", "quick-host.cjs");
  quickHost = spawn(process.execPath, [entry, "--ozone-platform=x11"], {
    stdio: ["pipe", "pipe", "ignore"],
    env: { ...process.env, QUICK_CARD_WIDTH_PX: String(QUICK_CARD_WIDTH_PX), QUICK_CARD_HEIGHT_PX: String(QUICK_CARD_HEIGHT_PX), QUICK_PADDING_PX: String(QUICK_PADDING_PX) },
  });
  require("node:readline")
    .createInterface({ input: quickHost.stdout })
    .on("line", (line) => {
      try {
        const message = JSON.parse(line);
        if (typeof message.edit === "string") openEditor(message.edit);
      } catch {}
    });
  // If the host dies with a line still in flight the write fails with EPIPE; without a listener that's an uncaught
  // exception (Electron's "A JavaScript error occurred in the main process" dialog).
  quickHost.stdin.on("error", () => {});
  quickHost.stdout.on("error", () => {});
  const host = quickHost;
  host.on("exit", () => {
    if (quickHost === host) quickHost = null;
  });
  return quickHost;
};
app.on("will-quit", () => quickHost?.stdin.end());

const showQuickCard = async (imagePath) => {
  const image = nativeImage.createFromPath(imagePath);
  if (image.isEmpty()) return;
  const id = String(nextQuickId++);
  const thumbnail = image.resize({ width: QUICK_CARD_WIDTH_PX * 2, quality: "good" }).toDataURL();
  if (isWayland()) {
    const { stdin } = ensureQuickHost();
    if (stdin.writable) stdin.write(`${JSON.stringify({ add: { id, path: imagePath, thumbnail } })}\n`);
    return;
  }
  quickCaptures.set(id, imagePath);
  const window = await ensureQuickWindow();
  window.webContents.send("quick:add", { id, thumbnail });
};

const isQuickSender = (event) => Boolean(quickWindow && !quickWindow.isDestroyed() && event.sender === quickWindow.webContents);
// The stack's height comes from the cards; the window hugs the bottom-left corner of the screen the mouse is on.
ipcMain.on("quick:layout", (event, contentHeight) => {
  if (!isQuickSender(event)) return;
  if (!(contentHeight > 0)) return quickWindow.hide();
  const { workArea } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  const width = QUICK_CARD_WIDTH_PX + QUICK_PADDING_PX * 2;
  const height = Math.min(workArea.height, Math.ceil(contentHeight));
  quickWindow.setBounds({ x: workArea.x, y: workArea.y + workArea.height - height, width, height });
  if (!quickWindow.isVisible()) quickWindow.showInactive();
});
ipcMain.handle("quick:copy", (event, id) => {
  const imagePath = isQuickSender(event) ? quickCaptures.get(String(id)) : null;
  const image = imagePath ? nativeImage.createFromPath(imagePath) : null;
  if (!image || image.isEmpty()) return { ok: false };
  clipboard.writeImage(image);
  return { ok: true };
});
ipcMain.handle("quick:save", async (event, id) => {
  const imagePath = isQuickSender(event) ? quickCaptures.get(String(id)) : null;
  if (!imagePath) return { ok: false };
  const filePath = await askCapturePath(null);
  if (!filePath) return { ok: false };
  fs.writeFileSync(filePath, nativeImage.createFromPath(imagePath).toPNG());
  return { ok: true };
});
ipcMain.on("quick:edit", (event, id) => {
  const imagePath = isQuickSender(event) ? quickCaptures.get(String(id)) : null;
  if (imagePath) openEditor(imagePath);
});
ipcMain.on("quick:dismiss", (event, id) => {
  if (isQuickSender(event)) quickCaptures.delete(String(id));
});

// A new file in a screenshots folder becomes a capture card once it has stopped growing.
const watchedFolders = new Set();
const watchFolder = (folder) => {
  watchedFolders.add(folder);
  const seen = new Set(fs.readdirSync(folder));
  fs.watch(folder, (_event, name) => {
    if (!name || seen.has(name) || !isScreenshotFile(name)) return;
    seen.add(name);
    if (!isEditingCaptures()) return;
    const file = path.join(folder, name);
    let lastSize = -1;
    const settle = () => {
      const size = fs.statSync(file, { throwIfNoEntry: false })?.size ?? 0;
      if (size && size === lastSize) return void showQuickCard(file);
      lastSize = size;
      setTimeout(settle, SCREENSHOT_SETTLE_MS);
    };
    setTimeout(settle, SCREENSHOT_SETTLE_MS);
  });
};

// Folders that show up later (the first Win+Impr Pant, Spectacle set to another folder) are picked up on the next look.
const watchScreenshots = () => {
  const look = () => screenshotFolders().filter((folder) => !watchedFolders.has(folder)).forEach(watchFolder);
  look();
  setInterval(look, SCREENSHOT_FOLDER_RETRY_MS);
};

// Where to save a PNG: ~/Imágenes/Capturas with the date as the name, unless changed in the dialog (null if cancelled).
const askCapturePath = async (parent) => {
  fs.mkdirSync(CAPTURE_FOLDER, { recursive: true });
  const stamp = new Date().toISOString().slice(0, 19).replace("T", " ").replace(/:/g, ".");
  const options = { defaultPath: path.join(CAPTURE_FOLDER, `Captura ${stamp}.png`), filters: [{ name: "PNG", extensions: ["png"] }] };
  const { canceled, filePath } = await (parent ? dialog.showSaveDialog(parent, options) : dialog.showSaveDialog(options));
  return canceled || !filePath ? null : filePath;
};

const editorOf = (event) => editors.get(event.sender.id);
ipcMain.handle("capture:image", (event) => editorOf(event)?.dataUrl ?? "");
ipcMain.handle("capture:copy", (event, dataUrl) => {
  if (!editorOf(event)) return { ok: false };
  const image = nativeImage.createFromDataURL(String(dataUrl));
  if (image.isEmpty()) return { ok: false };
  clipboard.writeImage(image);
  return { ok: true };
});
ipcMain.handle("capture:save", async (event, dataUrl) => {
  const editor = BrowserWindow.fromWebContents(event.sender);
  if (!editor || !editorOf(event)) return { ok: false };
  const filePath = await askCapturePath(editor);
  if (!filePath) return { ok: false };
  const image = nativeImage.createFromDataURL(String(dataUrl));
  fs.writeFileSync(filePath, image.toPNG());
  return { ok: true, path: filePath.replace(app.getPath("home"), "~") };
});
ipcMain.on("capture:close", (event) => {
  if (editorOf(event)) BrowserWindow.fromWebContents(event.sender)?.close();
});

// Installed from the .deb or the AppImage, new versions come from the landing (latest-linux.yml next to the packages).
// Nothing is downloaded without asking: Ajustes → General → Aplicación offers it, shows the download and installs it
// on "Actualizar y reiniciar" (or on quit once downloaded). Run from the repo (`pnpm start`) it never checks.
let autoUpdater = null;
let CancellationToken = null;
let downloadToken = null;
// state: idle | checking | none | available | downloading | ready | error (what Ajustes shows next to the version).
let updateStatus = { state: "idle" };
const setUpdateStatus = (status) => {
  updateStatus = status;
  for (const window of BrowserWindow.getAllWindows()) {
    if (!window.isDestroyed()) window.webContents.send("app-update", updateStatus);
  }
};
const errorMessage = (error) => String(error?.message ?? error).split("\n")[0];
const packageSize = (info) =>
  (info.files ?? []).find((file) => file.url.endsWith(process.env.APPIMAGE ? ".AppImage" : ".deb"))?.size ?? info.files?.[0]?.size;
const checkForUpdates = async () => {
  if (!autoUpdater || ["checking", "downloading", "ready"].includes(updateStatus.state)) return updateStatus;
  setUpdateStatus({ state: "checking" });
  try {
    await autoUpdater.checkForUpdates();
  } catch (error) {
    setUpdateStatus({ state: "error", message: errorMessage(error) });
  }
  return updateStatus;
};
const downloadUpdate = () => {
  if (!autoUpdater || updateStatus.state !== "available") return;
  const { version, size, releaseDate } = updateStatus;
  downloadToken = CancellationToken ? new CancellationToken() : null;
  setUpdateStatus({ state: "downloading", version, size, releaseDate, percent: 0, transferred: 0, bytesPerSecond: 0 });
  autoUpdater.downloadUpdate(downloadToken ?? undefined).catch((error) => {
    if (downloadToken?.cancelled) setUpdateStatus({ state: "available", version, size, releaseDate });
    else setUpdateStatus({ state: "error", message: errorMessage(error) });
  });
};
const watchForUpdates = () => {
  // Squirrel.Mac only installs signed builds, and the Mac build isn't signed: it's updated by rebuilding it.
  if (!app.isPackaged || IS_MAC) return;
  try {
    ({ autoUpdater } = require("electron-updater"));
  } catch {
    return;
  }
  try {
    const updaterDirectory = path.dirname(require.resolve("electron-updater"));
    ({ CancellationToken } = require(require.resolve("builder-util-runtime", { paths: [updaterDirectory] })));
  } catch {}
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on("error", (error) => {
    if (!downloadToken?.cancelled) setUpdateStatus({ state: "error", message: errorMessage(error) });
  });
  autoUpdater.on("update-not-available", () => setUpdateStatus({ state: "none", checkedAt: Date.now() }));
  autoUpdater.on("update-available", (info) =>
    setUpdateStatus({ state: "available", version: info.version, size: packageSize(info), releaseDate: info.releaseDate }),
  );
  autoUpdater.on("download-progress", (progress) =>
    setUpdateStatus({
      ...updateStatus,
      state: "downloading",
      percent: Math.round(progress.percent),
      transferred: progress.transferred,
      size: progress.total,
      bytesPerSecond: progress.bytesPerSecond,
    }),
  );
  autoUpdater.on("update-downloaded", (info) => setUpdateStatus({ state: "ready", version: info.version, size: updateStatus.size }));
  void checkForUpdates();
  setInterval(() => void checkForUpdates(), UPDATE_CHECK_MS);
};

ipcMain.handle("app:info", () => ({
  version: app.getVersion(),
  isPackaged: app.isPackaged,
  canCancelDownload: Boolean(CancellationToken),
  update: updateStatus,
}));
ipcMain.handle("app:check-updates", () => checkForUpdates());
ipcMain.on("app:download-update", downloadUpdate);
ipcMain.on("app:cancel-download", () => downloadToken?.cancel());
ipcMain.on("app:install-update", () => {
  if (!autoUpdater || updateStatus.state !== "ready") return;
  isQuitting = true;
  autoUpdater.quitAndInstall(false, true);
});

app.whenReady().then(() => {
  // macOS needs an app menu for Cmd+C/V/X/A/Z, Cmd+Q and Cmd+W (which closes to the menu bar like the close button).
  Menu.setApplicationMenu(IS_MAC ? Menu.buildFromTemplate([{ role: "appMenu" }, { role: "editMenu" }, { role: "windowMenu" }]) : null);
  buildTray();
  createWindow();
  // Another app may own the shortcut (or the portal may say no); Workspaces works without it.
  try {
    globalShortcut.register(TOGGLE_SHORTCUT, toggleMain);
  } catch {}
  watchForUpdates();
  watchScreenshots();
});

app.on("window-all-closed", () => {
  if (isQuitting || !tray) app.quit();
});
