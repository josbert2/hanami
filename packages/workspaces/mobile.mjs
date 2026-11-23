// Workspaces on the phone: a second, LAN-facing server (off until turned on in Ajustes → Teléfono) that serves a small
// web app and forwards a short allowlist of the API — read workspaces and sessions, send a message, see the live runs,
// stop one and answer a permission. Everything else stays on 127.0.0.1. A phone gets in only by pairing: the desktop
// shows a 6-digit code (5 minutes, one use, QR included) and the phone trades it for a long token, kept hashed here.
import { createHash, randomBytes, randomInt, randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import QRCode from "qrcode";

export const MOBILE_PORT = Number(process.env.LENS_MOBILE_PORT ?? 4365);
const STATE_FILE = join(homedir(), ".config", "react-scan-lens", "mobile.json");
const APP_FILE = new URL("./mobile/app.html", import.meta.url);
const PAIR_CODE_MS = 5 * 60 * 1000;
const PAIR_ATTEMPTS_MAX = 8;
const DEVICES_MAX = 6;
const LAST_SEEN_WRITE_MS = 60 * 1000;

// What the phone may call, after its token checks out. Paths are the desktop API's own.
const ALLOWED = [
  // The live stream (SSE): the native iOS app follows runs, progress and permissions from here instead of polling.
  ["GET", /^\/api\/events$/],
  ["GET", /^\/api\/workspaces$/],
  ["GET", /^\/api\/workspaces\/[\w-]+\/favicon$/],
  ["GET", /^\/api\/workspaces\/[\w-]+\/diff$/],
  ["GET", /^\/api\/workspaces\/[\w-]+\/sessions$/],
  ["GET", /^\/api\/workspaces\/[\w-]+\/sessions\/[\w-]+$/],
  ["GET", /^\/api\/workspaces\/[\w-]+\/sessions\/[\w-]+\/image$/],
  ["POST", /^\/api\/workspaces\/[\w-]+\/messages$/],
  ["GET", /^\/api\/runs$/],
  ["POST", /^\/api\/runs\/[\w-]+\/stop$/],
  ["GET", /^\/api\/permissions$/],
  ["POST", /^\/api\/permissions\/[\w-]+$/],
  // Bots y sus salas de grupo: verlos, abrir su chat (un workspace más), leer su alma y memoria, editar la memoria,
  // olvidar una línea, pausarlos y ver qué aprendió cada chat.
  ["GET", /^\/api\/bots$/],
  ["PATCH", /^\/api\/bots\/[\w-]+$/],
  ["GET", /^\/api\/bots\/[\w-]+\/avatar$/],
  ["POST", /^\/api\/bots\/[\w-]+\/abrir$/],
  ["GET", /^\/api\/bots\/[\w-]+\/aprendizaje$/],
  ["GET", /^\/api\/bots\/[\w-]+\/archivos\/(SOUL|MEMORY)\.md$/],
  ["PUT", /^\/api\/bots\/[\w-]+\/archivos\/MEMORY\.md$/],
  ["POST", /^\/api\/bots\/[\w-]+\/memoria\/olvidar$/],
  ["GET", /^\/api\/bot-grupos$/],
  ["POST", /^\/api\/bot-grupos\/[\w-]+\/abrir$/],
  // «Pedir a un bot» desde un workspace: el escritorio elige el bot que encaja y le pasa la tarea.
  ["POST", /^\/api\/workspaces\/[\w-]+\/bot-tarea$/],
  // Proyectos (como en Claude): crear uno y leer o editar sus instrucciones (su CLAUDE.md).
  ["POST", /^\/api\/proyectos$/],
  ["GET", /^\/api\/proyectos\/[\w-]+\/instrucciones$/],
  ["PUT", /^\/api\/proyectos\/[\w-]+\/instrucciones$/],
];

// The account relay (phone-relay.mjs) answers phones with this same list.
export const isPhoneAllowed = (method, path) => ALLOWED.some(([allowedMethod, pattern]) => allowedMethod === method && pattern.test(path));

const hashToken = (token) => createHash("sha256").update(token).digest("hex");

const readState = () => {
  try {
    const state = JSON.parse(readFileSync(STATE_FILE, "utf8"));
    return { enabled: state.enabled === true, devices: Array.isArray(state.devices) ? state.devices : [] };
  } catch {
    return { enabled: false, devices: [] };
  }
};
const writeState = (state) => {
  mkdirSync(dirname(STATE_FILE), { recursive: true });
  writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), { mode: 0o600 });
};

// The address the phone reaches: the one this machine uses for its default route (Wi-Fi or cable), not a Docker bridge.
export const lanAddress = () => {
  try {
    return execFileSync("ip", ["route", "get", "1.1.1.1"], { encoding: "utf8" }).match(/src (\d+\.\d+\.\d+\.\d+)/)?.[1] ?? null;
  } catch {
    return null;
  }
};

export const createMobile = ({ route, onChange = () => {} }) => {
  let server = null;
  let pairing = null;
  let attempts = 0;
  const lastSeenWrites = new Map();

  const publicDevices = () => readState().devices.map(({ id, name, createdAt, lastSeenAt }) => ({ id, name, createdAt, lastSeenAt }));
  const appUrl = () => {
    const address = lanAddress();
    return address ? `http://${address}:${MOBILE_PORT}/` : null;
  };
  const status = () => ({ enabled: readState().enabled, listening: Boolean(server?.listening), url: appUrl(), port: MOBILE_PORT, devices: publicDevices() });

  const deviceFor = (request) => {
    const token = (request.headers.authorization ?? "").replace(/^Bearer\s+/i, "");
    if (!token) return null;
    const state = readState();
    const device = state.devices.find((item) => item.tokenHash === hashToken(token));
    if (device && Date.now() - (lastSeenWrites.get(device.id) ?? 0) > LAST_SEEN_WRITE_MS) {
      lastSeenWrites.set(device.id, Date.now());
      device.lastSeenAt = Date.now();
      writeState(state);
    }
    return device ?? null;
  };

  const send = (response, status, body) => {
    response.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
    response.end(JSON.stringify(body));
  };
  const readJson = (request) =>
    new Promise((resolve) => {
      let text = "";
      request.on("data", (chunk) => {
        text += chunk;
        if (text.length > 4096) request.destroy();
      });
      request.on("end", () => {
        try {
          resolve(JSON.parse(text || "{}"));
        } catch {
          resolve({});
        }
      });
    });

  const handle = async (request, response) => {
    const url = new URL(request.url ?? "/", "http://phone");
    const path = url.pathname;
    if (request.method === "GET" && (path === "/" || path === "/index.html")) {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-frame-options": "DENY" });
      return response.end(readFileSync(APP_FILE));
    }
    if (request.method === "GET" && path === "/manifest.webmanifest") {
      response.writeHead(200, { "content-type": "application/manifest+json" });
      return response.end(JSON.stringify({ name: "Workspaces", short_name: "Workspaces", start_url: "/", display: "standalone", background_color: "#141414", theme_color: "#141414" }));
    }
    if (request.method === "POST" && path === "/pair") {
      const body = await readJson(request);
      const code = String(body.code ?? "").replace(/\D/g, "");
      if (!pairing || Date.now() > pairing.expiresAt || attempts >= PAIR_ATTEMPTS_MAX) return send(response, 410, { error: "El código venció. Pide uno nuevo en Workspaces → Ajustes → Teléfono." });
      if (code !== pairing.code) {
        attempts += 1;
        return send(response, 401, { error: "Ese código no es. Revísalo en el escritorio." });
      }
      pairing = null;
      const token = randomBytes(32).toString("base64url");
      const state = readState();
      const device = { id: randomUUID(), name: String(body.name ?? "Teléfono").slice(0, 40) || "Teléfono", tokenHash: hashToken(token), createdAt: Date.now(), lastSeenAt: Date.now() };
      state.devices = [...state.devices, device].slice(-DEVICES_MAX);
      writeState(state);
      onChange(status());
      return send(response, 200, { token, device: { id: device.id, name: device.name } });
    }
    if (path.startsWith("/api/")) {
      if (!deviceFor(request)) return send(response, 401, { error: "Este teléfono ya no está emparejado." });
      if (!isPhoneAllowed(request.method, path)) return send(response, 403, { error: "Eso no se puede hacer desde el teléfono." });
      // Forwarded to the desktop API as if it came from this machine: the token above is what lets it through.
      request.headers.host = "localhost";
      delete request.headers.origin;
      delete request.headers.referer;
      return route(request, response);
    }
    send(response, 404, { error: "No existe" });
  };

  const listen = () =>
    new Promise((resolve) => {
      if (server?.listening) return resolve();
      server = createServer((request, response) => {
        handle(request, response).catch((error) => {
          if (!response.headersSent) send(response, error.status ?? 500, { error: error.message });
          else response.end();
        });
      });
      server.on("error", (error) => {
        console.error(`[teléfono] no pude abrir el puerto ${MOBILE_PORT}:`, error.message);
        server = null;
        resolve();
      });
      server.listen(MOBILE_PORT, "0.0.0.0", () => resolve());
    });
  const close = () =>
    new Promise((resolve) => {
      if (!server) return resolve();
      server.close(() => resolve());
      server.closeAllConnections?.();
      server = null;
    });

  return {
    status,
    start: async () => {
      if (readState().enabled) await listen();
    },
    setEnabled: async (isOn) => {
      const state = readState();
      state.enabled = Boolean(isOn);
      writeState(state);
      if (state.enabled) await listen();
      else {
        pairing = null;
        await close();
      }
      onChange(status());
      return status();
    },
    // A fresh code (and its QR) to pair one phone; the old one stops working.
    newPairing: async () => {
      if (!readState().enabled) throw Object.assign(new Error("Activa el acceso desde el teléfono primero"), { status: 409 });
      pairing = { code: String(randomInt(0, 1_000_000)).padStart(6, "0"), expiresAt: Date.now() + PAIR_CODE_MS };
      attempts = 0;
      const url = appUrl();
      const link = url ? `${url}#codigo=${pairing.code}` : null;
      const qr = link ? await QRCode.toString(link, { type: "svg", margin: 1, errorCorrectionLevel: "M" }) : null;
      return { code: pairing.code, expiresAt: pairing.expiresAt, url, link, qr };
    },
    forget: (deviceId) => {
      const state = readState();
      state.devices = state.devices.filter((device) => device.id !== deviceId);
      writeState(state);
      onChange(status());
      return status();
    },
  };
};
