// Referencias: the mockups taken apart into fichas the agents look at before designing. Each ficha is one frame of a
// mockup (a variant or a state, marked with data-frame): its capture, the pattern it solves, its anatomy and the
// decision behind it. They are references, not templates: an agent reads the capture and the anatomy and designs
// again, and only opens the HTML for an exact detail.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";

const MOCKUPS_DIRECTORY = join(homedir(), ".cache", "agentation", "mockups");
const DIRECTORY = join(homedir(), ".cache", "agentation", "referencias");
const INDEX_FILE = join(DIRECTORY, "index.json");
const WORKSPACES_URL = `http://localhost:${process.env.LENS_WORKSPACES_PORT ?? 4360}`;
const CHROME = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((path) => existsSync(path));
const MOCKUP_ID_PATTERN = /^[\w-]+$/;
const VIEWPORT_WIDTH = 1440;
const CAPTURE_MAX_HEIGHT = 2400;
const FRAMES_PER_MOCKUP = 24;
const FRAME_TEXT_MAX = 1500;
const SEARCH_LIMIT = 3;

const readIndex = () => {
  try {
    const parsed = JSON.parse(readFileSync(INDEX_FILE, "utf8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};
const writeIndex = (fichas) => {
  mkdirSync(DIRECTORY, { recursive: true });
  writeFileSync(`${INDEX_FILE}.tmp`, JSON.stringify(fichas, null, 2));
  renameSync(`${INDEX_FILE}.tmp`, INDEX_FILE);
};

const fold = (text) => String(text ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const slug = (text) => fold(text).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "frame";

export const referenciaFile = (id, extension) => {
  if (!MOCKUP_ID_PATTERN.test(id)) throw new Error("Esa referencia no existe");
  const path = join(DIRECTORY, `${id}.${extension}`);
  if (!existsSync(path)) throw new Error("Esa referencia no existe");
  return path;
};

// ── Chrome over DevTools: open the mockup once, measure its leaf frames and capture each one ──

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const openChrome = async () => {
  if (!CHROME) throw new Error("No hay Chrome ni Chromium para sacar las capturas");
  const profile = mkdtempSync(join(tmpdir(), "referencias-"));
  const child = spawn(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run", "--remote-debugging-port=0", `--user-data-dir=${profile}`, `--window-size=${VIEWPORT_WIDTH},900`, "about:blank"], { stdio: "ignore" });
  // Chrome keeps writing its profile for a moment after the kill: wait for it to exit before removing the folder
  const exited = new Promise((resolve) => child.once("exit", resolve));
  const close = async () => {
    child.kill();
    await Promise.race([exited, sleep(3000)]);
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  };
  try {
    let port;
    for (let attempt = 0; attempt < 50 && !port; attempt++) {
      await sleep(100);
      const file = join(profile, "DevToolsActivePort");
      if (existsSync(file)) port = readFileSync(file, "utf8").split("\n")[0];
    }
    if (!port) throw new Error("Chrome no abrió su puerto de DevTools");
    const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
    const page = targets.find((target) => target.type === "page");
    const socket = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      socket.onopen = resolve;
      socket.onerror = () => reject(new Error("No pude conectarme a Chrome"));
    });
    let nextId = 0;
    const pending = new Map();
    const waiters = [];
    socket.onmessage = (event) => {
      const message = JSON.parse(event.data);
      if (message.id && pending.has(message.id)) {
        const { resolve, reject } = pending.get(message.id);
        pending.delete(message.id);
        if (message.error) reject(new Error(message.error.message));
        else resolve(message.result);
      } else if (message.method) {
        for (const waiter of waiters.splice(0)) {
          if (waiter.method === message.method) waiter.resolve();
          else waiters.push(waiter);
        }
      }
    };
    const send = (method, params = {}) =>
      new Promise((resolve, reject) => {
        const id = ++nextId;
        pending.set(id, { resolve, reject });
        socket.send(JSON.stringify({ id, method, params }));
      });
    const once = (method) => new Promise((resolve) => waiters.push({ method, resolve }));
    return {
      send,
      once,
      close: () => {
        socket.close();
        return close();
      },
    };
  } catch (error) {
    await close().catch(() => {});
    throw error;
  }
};

// the frames worth a ficha: the ones with no frame inside (a state of a variant, or a variant with no states)
const MEASURE = `(() => {
  const leaves = [...document.querySelectorAll("[data-frame]")].filter((el) => !el.querySelector("[data-frame]"));
  const seen = new Map();
  return leaves.slice(0, ${FRAMES_PER_MOCKUP}).map((el) => {
    const name = el.getAttribute("data-frame").trim();
    const count = (seen.get(name) ?? 0) + 1;
    seen.set(name, count);
    const parent = el.parentElement?.closest("[data-frame]")?.getAttribute("data-frame") ?? "";
    const box = el.getBoundingClientRect();
    const text = (el.innerText || "").replace(/\\s+/g, " ").trim();
    return { name: count > 1 ? name + " " + count : name, parent, x: box.x + scrollX, y: box.y + scrollY, width: box.width, height: box.height, text, html: el.outerHTML };
  }).filter((frame) => frame.width > 40 && frame.height > 40);
})()`;

const captureFrames = async (mockupId) => {
  const chrome = await openChrome();
  try {
    await chrome.send("Page.enable");
    const loaded = chrome.once("Page.loadEventFired");
    await chrome.send("Page.navigate", { url: `${WORKSPACES_URL}/api/mockups/${mockupId}` });
    await Promise.race([loaded, sleep(15_000)]);
    await sleep(800); // fonts and late layout
    const { result } = await chrome.send("Runtime.evaluate", { expression: MEASURE, returnByValue: true });
    const frames = result.value ?? [];
    const shots = [];
    for (const frame of frames) {
      const clip = { x: Math.max(0, frame.x), y: Math.max(0, frame.y), width: Math.min(frame.width, 2560), height: Math.min(frame.height, CAPTURE_MAX_HEIGHT), scale: 1 };
      const { data } = await chrome.send("Page.captureScreenshot", { format: "webp", quality: 82, clip, captureBeyondViewport: true });
      shots.push({ ...frame, image: Buffer.from(data, "base64") });
    }
    return shots;
  } finally {
    await chrome.close().catch(() => {});
  }
};

// ── The fichas' words: one call per mockup, the pattern, anatomy and decision of each frame ──

const fichasPrompt = (meta, frames) => `Eres un director de diseño que cataloga referencias de UI. Te paso los frames de un mockup (cada uno es una pantalla, variante o estado). Para cada frame escribe una ficha que sirva de referencia a otro diseñador: qué problema resuelve y cómo, sin copiar textos.

Pedido del mockup: ${meta.pedido ?? ""}
${meta.pagina ? `Página: ${meta.pagina}` : ""}

Frames:
${frames.map((frame, index) => `[${index}] «${frame.name}»${frame.parent ? ` (dentro de «${frame.parent}»)` : ""}: ${frame.text.slice(0, FRAME_TEXT_MAX)}`).join("\n\n")}

Responde SOLO un JSON, un arreglo con un objeto por frame, en el mismo orden:
[{"i": 0, "patron": "nombre corto del patrón, p. ej. «Tabla densa con acciones por fila»", "tipo": "pantalla | tabla | lista | tarjeta | formulario | detalle | vacío | cargando | error | navegación | cabecera | modal | panel | gráfico | otro", "anatomia": ["parte: qué es y cómo va (jerarquía, qué destaca)", "…"], "decision": "por qué está resuelto así, en una o dos frases", "etiquetas": ["palabras", "para", "buscar"]}]
En español neutro. Anatomía de 3 a 6 puntos.`;

const parseFichas = (text) => {
  const json = String(text).match(/\[[\s\S]*\]/)?.[0];
  try {
    const parsed = JSON.parse(json ?? "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const projectOf = (meta) => {
  const folder = String(meta.carpeta ?? "").replace(/\/+$/, "");
  return folder ? folder.split("/").pop() : meta.pagina ? new URL(meta.pagina).host : "";
};

const jobs = new Map();
export const referenciasStatus = () => ({ count: readIndex().length, running: [...jobs.values()] });

/** Takes a mockup apart into fichas (replacing the ones it had). `ask` is the one-shot model call. */
export const extractReferencias = async (mockupId, ask) => {
  if (!MOCKUP_ID_PATTERN.test(mockupId) || !existsSync(join(MOCKUPS_DIRECTORY, mockupId, "mockup.html"))) throw new Error("Ese mockup no existe");
  if (jobs.has(mockupId)) throw new Error("Ese mockup ya se está procesando");
  jobs.set(mockupId, { mockupId, startedAt: Date.now() });
  try {
    let meta = {};
    try {
      meta = JSON.parse(readFileSync(join(MOCKUPS_DIRECTORY, mockupId, "meta.json"), "utf8"));
    } catch {}
    const frames = await captureFrames(mockupId);
    if (!frames.length) throw new Error("Ese mockup no tiene frames marcados con data-frame");
    const words = parseFichas(await ask(fichasPrompt(meta, frames)));
    mkdirSync(DIRECTORY, { recursive: true });
    const kept = readIndex().filter((ficha) => ficha.mockupId !== mockupId);
    for (const old of readdirSync(DIRECTORY).filter((name) => name.startsWith(`${mockupId}--`))) rmSync(join(DIRECTORY, old), { force: true });
    const added = frames.map((frame, index) => {
      const about = words.find((word) => Number(word.i) === index) ?? {};
      const id = `${mockupId}--${String(index).padStart(2, "0")}-${slug(frame.name)}`;
      writeFileSync(join(DIRECTORY, `${id}.webp`), frame.image);
      writeFileSync(join(DIRECTORY, `${id}.html`), frame.html);
      return {
        id,
        mockupId,
        frame: frame.name,
        variante: frame.parent || null,
        proyecto: projectOf(meta),
        pedido: meta.pedido ?? "",
        patron: String(about.patron ?? frame.name).slice(0, 120),
        tipo: String(about.tipo ?? "otro").slice(0, 30),
        anatomia: (Array.isArray(about.anatomia) ? about.anatomia : []).map(String).slice(0, 8),
        decision: String(about.decision ?? "").slice(0, 600),
        etiquetas: (Array.isArray(about.etiquetas) ? about.etiquetas : []).map(String).slice(0, 12),
        ancho: Math.round(frame.width),
        alto: Math.round(Math.min(frame.height, CAPTURE_MAX_HEIGHT)),
        creado: new Date().toISOString(),
      };
    });
    writeIndex([...added, ...kept]);
    return added;
  } finally {
    jobs.delete(mockupId);
  }
};

export const removeReferencia = (id) => {
  const fichas = readIndex();
  if (!fichas.some((ficha) => ficha.id === id)) throw new Error("Esa referencia no existe");
  writeIndex(fichas.filter((ficha) => ficha.id !== id));
  for (const extension of ["webp", "html"]) rmSync(join(DIRECTORY, `${id}.${extension}`), { force: true });
};

/** All fichas, or the ones that match: ranked by words, then spread so no two come from the same mockup. */
export const listReferencias = ({ texto, proyecto, tipo, limite, variadas } = {}) => {
  let fichas = readIndex();
  if (proyecto) fichas = fichas.filter((ficha) => fold(ficha.proyecto) === fold(proyecto));
  if (tipo) fichas = fichas.filter((ficha) => fold(ficha.tipo) === fold(tipo));
  const words = fold(texto).split(/\s+/).filter((word) => word.length > 1);
  if (words.length) {
    const score = (ficha) => {
      const hay = fold([ficha.patron, ficha.tipo, ficha.frame, ficha.etiquetas.join(" "), ficha.anatomia.join(" "), ficha.pedido].join(" "));
      return words.reduce((sum, word) => sum + (hay.includes(word) ? (fold(ficha.patron).includes(word) ? 3 : 1) : 0), 0);
    };
    fichas = fichas
      .map((ficha) => [ficha, score(ficha)])
      .filter(([, points]) => points > 0)
      .sort((first, second) => second[1] - first[1])
      .map(([ficha]) => ficha);
  }
  if (variadas) {
    const seen = new Set();
    fichas = fichas.filter((ficha) => !seen.has(ficha.mockupId) && seen.add(ficha.mockupId));
  }
  return fichas.slice(0, Number(limite) || (variadas ? SEARCH_LIMIT : fichas.length));
};
