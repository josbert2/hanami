import { existsSync, readdirSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { createServer as createHttpServer } from "node:http";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { chromium } from "playwright-core";
import type { BrowserContext, CDPSession, Page, Request } from "playwright-core";
import { createServer as createViteServer } from "vite";
import { WebSocketServer } from "ws";
import type { WebSocket } from "ws";
import { createMobileAnnotation, fetchClaudeAgents } from "./agentation.ts";
import { LAB_DEVICES, LAB_MODE, LAB_NAME, NETWORK_PRESETS, findDevice } from "./devices.ts";
import { installPageTools } from "./page-tools.ts";

const PORT = Number(process.env.PORT ?? (LAB_MODE === "desktop" ? 4341 : 4340));
const PACKAGE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CAPTURES_DIR = path.join(PACKAGE_DIR, "captures");
const SCREENCAST_QUALITY = 95;
const MAX_RECENT_ERRORS = 10;

const findChromium = () => {
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH;
  const cacheDir = path.join(homedir(), ".cache", "ms-playwright");
  if (!existsSync(cacheDir)) return undefined;
  const chromiumDirs = readdirSync(cacheDir)
    .filter((entry) => /^chromium-\d+$/.test(entry))
    .sort((first, second) => Number(second.split("-")[1]) - Number(first.split("-")[1]));
  for (const chromiumDir of chromiumDirs) {
    for (const platformDir of ["chrome-linux64", "chrome-linux"]) {
      const executable = path.join(cacheDir, chromiumDir, platformDir, "chrome");
      if (existsSync(executable)) return executable;
    }
  }
  return undefined;
};

const browserPromise = chromium.launch({ executablePath: findChromium(), headless: true });

const normalizeUrl = (rawUrl: string) => {
  const trimmedUrl = rawUrl.trim();
  if (/^[a-z]+:\/\//i.test(trimmedUrl)) return trimmedUrl;
  const isLocal = /^(localhost|127\.|0\.0\.0\.0|192\.168\.|10\.)/.test(trimmedUrl);
  return `${isLocal ? "http" : "https"}://${trimmedUrl}`;
};

const slugify = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

interface PickedElement {
  selector: string;
  component: string | null;
  tag: string;
  text: string;
}

const createLabSession = (socket: WebSocket) => {
  let context: BrowserContext | null = null;
  let page: Page | null = null;
  let cdp: CDPSession | null = null;
  let device = findDevice("");
  let isLandscape = false;
  let networkKey = "none";
  let cpuRate = 1;
  let requestCounter = 0;
  let inputQueue: Promise<unknown> = Promise.resolve();
  const requestIds = new WeakMap<Request, { id: number; startedAt: number }>();
  const recentErrors: Array<string> = [];

  const send = (message: Record<string, unknown>) => {
    if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message));
  };

  const notify = (level: "info" | "error", text: string) => send({ type: "notice", level, text });

  const rememberError = (text: string) => {
    recentErrors.push(text);
    if (recentErrors.length > MAX_RECENT_ERRORS) recentErrors.shift();
  };

  // Set by the Lens app's clean view: the page takes exactly the room it has on screen, at real size.
  let fittedViewport: { width: number; height: number } | null = null;

  const getViewport = () =>
    fittedViewport ??
    (isLandscape ? { width: device.height, height: device.width } : { width: device.width, height: device.height });

  const startScreencast = async () => {
    if (!cdp) return;
    const viewport = getViewport();
    await cdp.send("Page.startScreencast", {
      format: "jpeg",
      quality: SCREENCAST_QUALITY,
      maxWidth: Math.round(viewport.width * device.deviceScaleFactor),
      maxHeight: Math.round(viewport.height * device.deviceScaleFactor),
    });
    send({
      type: "viewport",
      device: device.name,
      width: viewport.width,
      height: viewport.height,
      deviceScaleFactor: device.deviceScaleFactor,
      isLandscape,
    });
  };

  const sendState = async () => {
    if (!page) return;
    send({ type: "state", url: page.url(), title: await page.title().catch(() => "") });
  };

  const wirePage = (activePage: Page) => {
    activePage.on("framenavigated", (frame) => {
      if (frame === activePage.mainFrame()) void sendState();
    });
    activePage.on("load", () => void sendState());
    activePage.on("console", (message) => {
      const location = message.location();
      const level = message.type();
      if (level === "error") rememberError(message.text());
      send({
        type: "console",
        level,
        text: message.text(),
        source: location.url ? `${location.url.split("/").pop()}:${location.lineNumber}` : "",
      });
    });
    activePage.on("pageerror", (error) => {
      rememberError(error.message);
      send({ type: "console", level: "error", text: error.stack ?? error.message, source: "excepción" });
    });
    activePage.on("request", (request) => {
      const id = ++requestCounter;
      requestIds.set(request, { id, startedAt: Date.now() });
      send({ type: "request", id, method: request.method(), url: request.url(), resourceType: request.resourceType() });
    });
    activePage.on("requestfinished", async (request) => {
      const tracked = requestIds.get(request);
      if (!tracked) return;
      const [response, sizes] = await Promise.all([
        request.response().catch(() => null),
        request.sizes().catch(() => null),
      ]);
      const status = response?.status() ?? 0;
      if (status >= 400) rememberError(`${status} ${request.method()} ${request.url()}`);
      send({
        type: "response",
        id: tracked.id,
        status,
        size: sizes ? sizes.responseBodySize + sizes.responseHeadersSize : 0,
        duration: Date.now() - tracked.startedAt,
      });
    });
    activePage.on("requestfailed", (request) => {
      const tracked = requestIds.get(request);
      if (!tracked) return;
      const failure = request.failure()?.errorText ?? "falló";
      rememberError(`${failure} ${request.url()}`);
      send({ type: "response", id: tracked.id, status: 0, failure, duration: Date.now() - tracked.startedAt });
    });
  };

  const applyThrottle = async () => {
    if (!cdp) return;
    const preset = NETWORK_PRESETS[networkKey] ?? NETWORK_PRESETS.none;
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", {
      offline: preset.offline,
      latency: preset.latency,
      downloadThroughput: preset.download,
      uploadThroughput: preset.upload,
    });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpuRate });
  };

  const closeContext = async () => {
    const previousContext = context;
    context = null;
    page = null;
    cdp = null;
    await previousContext?.close().catch(() => {});
  };

  const navigate = async (rawUrl: string) => {
    if (!page || !rawUrl.trim()) return;
    const targetUrl = normalizeUrl(rawUrl);
    try {
      await page.goto(targetUrl, { waitUntil: "commit" });
    } catch (error) {
      notify("error", `No se pudo abrir ${targetUrl}: ${(error as Error).message.split("\n")[0]}`);
    }
    await sendState();
  };

  const openDevice = async (targetUrl: string) => {
    await closeContext();
    const browser = await browserPromise;
    const viewport = getViewport();
    const newContext = await browser.newContext({
      viewport,
      deviceScaleFactor: device.deviceScaleFactor,
      userAgent: device.userAgent,
      isMobile: device.isMobile,
      hasTouch: device.hasTouch,
      ignoreHTTPSErrors: true,
    });
    await newContext.addInitScript(() => {
      (window as any).__REACT_SCAN_MOBILE_LAB__ = true;
    });
    await newContext.addInitScript(installPageTools);
    const newPage = await newContext.newPage();
    const newCdp = await newContext.newCDPSession(newPage);
    context = newContext;
    page = newPage;
    cdp = newCdp;
    wirePage(newPage);
    await applyThrottle();
    newCdp.on("Page.screencastFrame", (frame) => {
      send({ type: "frame", data: frame.data });
      newCdp.send("Page.screencastFrameAck", { sessionId: frame.sessionId }).catch(() => {});
    });
    await startScreencast();
    await navigate(targetUrl);
  };

  const enqueueInput = (dispatch: () => Promise<unknown>) => {
    inputQueue = inputQueue.then(dispatch).catch(() => {});
  };

  const takeScreenshot = async () => {
    if (!page) throw new Error("No hay página abierta");
    const buffer = await page.screenshot({ type: "png" });
    await mkdir(CAPTURES_DIR, { recursive: true });
    const orientation = isLandscape ? "-horizontal" : "";
    const filePath = path.join(CAPTURES_DIR, `${Date.now()}-${slugify(device.name)}${orientation}.png`);
    await writeFile(filePath, buffer);
    return { filePath, dataUrl: `data:image/png;base64,${buffer.toString("base64")}` };
  };

  const handlers: Record<string, (message: any) => Promise<void> | void> = {
    open: async (message) => {
      device = findDevice(message.device);
      isLandscape = Boolean(message.isLandscape);
      networkKey = message.network ?? "none";
      cpuRate = Number(message.cpuRate) || 1;
      await openDevice(message.url ?? "");
    },
    // Resizes the live page instead of reopening it, so the state of the app survives a window resize.
    fitViewport: async (message) => {
      const width = Math.round(Number(message.width));
      const height = Math.round(Number(message.height));
      if (!page || !cdp || !(width >= 320) || !(height >= 320)) return;
      fittedViewport = { width, height };
      await cdp.send("Page.stopScreencast").catch(() => {});
      await page.setViewportSize(fittedViewport);
      await startScreencast();
    },
    setDevice: async (message) => {
      fittedViewport = null;
      device = findDevice(message.device);
      isLandscape = Boolean(message.isLandscape);
      await openDevice(page?.url() ?? "");
    },
    navigate: (message) => navigate(message.url),
    reload: async () => {
      await page?.reload({ waitUntil: "commit" }).catch(() => {});
    },
    back: async () => {
      await page?.goBack({ waitUntil: "commit" }).catch(() => {});
    },
    forward: async () => {
      await page?.goForward({ waitUntil: "commit" }).catch(() => {});
    },
    throttle: async (message) => {
      networkKey = message.network ?? networkKey;
      cpuRate = Number(message.cpuRate) || 1;
      await applyThrottle();
    },
    touch: (message) => {
      const touchType = { start: "touchStart", move: "touchMove", end: "touchEnd" }[message.phase as string];
      if (!touchType) return;
      enqueueInput(async () =>
        cdp?.send("Input.dispatchTouchEvent", {
          type: touchType as "touchStart",
          touchPoints: message.phase === "end" ? [] : [{ x: message.x, y: message.y }],
        }),
      );
    },
    mouse: (message) => {
      const mouseType = { move: "mouseMoved", down: "mousePressed", up: "mouseReleased" }[message.phase as string];
      if (!mouseType) return;
      enqueueInput(async () =>
        cdp?.send("Input.dispatchMouseEvent", {
          type: mouseType as "mouseMoved",
          x: message.x,
          y: message.y,
          button: message.phase === "move" ? "none" : "left",
          buttons: message.phase === "down" || message.isDragging ? 1 : 0,
          clickCount: message.phase === "move" ? 0 : 1,
        }),
      );
    },
    // Clicks a react-scan toolbar button inside the emulated page, so the lens can be driven from the side panel.
    lens: async (message) => {
      if (!page) return;
      const wasClicked = await page
        .evaluate((buttonId) => {
          const button = document.getElementById("react-scan-root")?.shadowRoot?.getElementById(buttonId);
          if (!(button instanceof HTMLElement)) return false;
          button.click();
          return true;
        }, String(message.buttonId))
        .catch(() => false);
      if (!wasClicked) notify("error", "Esta página no tiene react-scan-lens cargado");
    },
    wheel: (message) => {
      enqueueInput(async () =>
        cdp?.send("Input.dispatchMouseEvent", {
          type: "mouseWheel",
          x: message.x,
          y: message.y,
          deltaX: message.deltaX,
          deltaY: message.deltaY,
        }),
      );
    },
    key: (message) => {
      enqueueInput(async () => page?.keyboard.press(message.key));
    },
    text: (message) => {
      enqueueInput(async () => page?.keyboard.insertText(message.text));
    },
    pick: async (message) => {
      if (!page) return;
      const element = await page.evaluate(
        ({ x, y }) => (window as any).__mobileLab?.pickAt(x, y) ?? null,
        { x: message.x, y: message.y },
      );
      send({ type: "picked", element });
    },
    overflow: async () => {
      if (!page) return;
      const report = await page.evaluate(() => (window as any).__mobileLab?.findOverflow() ?? null);
      send({ type: "overflow", report });
    },
    tree: async () => {
      if (!page) return;
      const tree = await page.evaluate(() => (window as any).__mobileLab?.buildTree() ?? null);
      send({ type: "tree", tree });
    },
    highlightNode: async (message) => {
      await page?.evaluate((nodeId) => (window as any).__mobileLab?.highlightNode(nodeId), message.nodeId).catch(() => {});
    },
    selectNode: async (message) => {
      if (!page) return;
      const element = await page.evaluate((nodeId) => (window as any).__mobileLab?.selectNode(nodeId) ?? null, message.nodeId);
      send({ type: "picked", element, source: "tree" });
    },
    clearMarks: async () => {
      await page?.evaluate(() => (window as any).__mobileLab?.clearMarks()).catch(() => {});
      send({ type: "picked", element: null });
    },
    screenshot: async () => {
      const { filePath, dataUrl } = await takeScreenshot();
      send({ type: "screenshot", path: filePath, dataUrl, device: device.name });
    },
    agents: async () => {
      try {
        send({ type: "agents", isAvailable: true, agents: await fetchClaudeAgents() });
      } catch {
        send({ type: "agents", isAvailable: false, agents: [] });
      }
    },
    annotate: async (message) => {
      if (!page) return;
      const pickedElement: PickedElement | null = message.element ?? null;
      const { filePath } = await takeScreenshot();
      const viewport = getViewport();
      const attributes: Record<string, string> = {
        origen: "mobile-lab",
        dispositivo: `${device.name}${isLandscape ? " (horizontal)" : ""}`,
        viewport: `${viewport.width}x${viewport.height} @${device.deviceScaleFactor}x`,
        userAgent: device.userAgent,
        captura: filePath,
        destino: message.agent || "*",
        enviadoEn: new Date().toISOString(),
      };
      if (pickedElement?.component) attributes.componente = pickedElement.component;
      if (recentErrors.length) attributes.erroresRecientes = recentErrors.join("\n");
      try {
        await createMobileAnnotation({
          pageUrl: page.url(),
          comment: message.comment,
          element: pickedElement ? `${pickedElement.tag} "${pickedElement.text}"` : "pantalla completa",
          elementPath: pickedElement?.selector ?? "",
          attributes,
        });
        send({ type: "annotated", ok: true, capture: filePath });
      } catch (error) {
        send({ type: "annotated", ok: false, error: (error as Error).message });
      }
    },
  };

  socket.on("message", async (rawMessage) => {
    let message: any;
    try {
      message = JSON.parse(rawMessage.toString());
    } catch {
      return;
    }
    const handler = handlers[message.type];
    if (!handler) return;
    try {
      await handler(message);
    } catch (error) {
      notify("error", (error as Error).message.split("\n")[0]);
    }
  });

  socket.on("close", () => void closeContext());

  send({
    type: "init",
    mode: LAB_MODE,
    name: LAB_NAME,
    devices: LAB_DEVICES.map(({ name, group, width, height, deviceScaleFactor }) => ({
      name,
      group,
      width,
      height,
      deviceScaleFactor,
    })),
    networkPresets: Object.entries(NETWORK_PRESETS).map(([key, preset]) => ({ key, label: preset.label })),
  });
};

let viteMiddlewares: ((request: any, response: any) => void) | null = null;
const httpServer = createHttpServer((request, response) => viteMiddlewares?.(request, response));

const vite = await createViteServer({
  root: path.join(PACKAGE_DIR, "app"),
  plugins: [react()],
  appType: "spa",
  // Both labs serve the same app from their own process, so each keeps its own dependency cache.
  cacheDir: path.join(PACKAGE_DIR, "node_modules", `.vite-${LAB_MODE}`),
  server: { middlewareMode: true, hmr: { server: httpServer } },
});
viteMiddlewares = vite.middlewares;

const labSockets = new WebSocketServer({ noServer: true });
labSockets.on("connection", createLabSession);
httpServer.on("upgrade", (request, socket, head) => {
  if (!request.url?.startsWith("/lab")) return;
  labSockets.handleUpgrade(request, socket, head, (webSocket) => labSockets.emit("connection", webSocket, request));
});

httpServer.listen(PORT, () => {
  console.log(`${LAB_NAME} listo en http://localhost:${PORT}`);
});

const shutdown = async () => {
  await (await browserPromise).close().catch(() => {});
  await vite.close();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
