// Transferir: pass files between this PC and another PC on the same wifi, with nothing installed on the other one.
// The other PC opens a link in its browser and gets a small page to send and download files. That page lives
// on its own server (127.0.0.1:4362), never on Workspaces' port: 4360 holds the Claude sessions and the credentials.
// WSL runs in NAT, so Windows forwards the LAN port 4361 to it (netsh portproxy → 127.0.0.1:4362, which WSL's
// localhost relay brings in). Every PC joins with the 6-digit code or the link's key and gets its own token.
import { execFile } from "node:child_process";
import { randomBytes, randomInt, randomUUID } from "node:crypto";
import { createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { Socket } from "node:net";
import { homedir, networkInterfaces } from "node:os";
import { basename, extname, join } from "node:path";
import { IS_WINDOWS } from "./platform.mjs";
import { promisify } from "node:util";

const run = promisify(execFile);
const PUBLIC_PORT = Number(process.env.LENS_TRANSFER_PORT ?? 4361);
const INTERNAL_PORT = Number(process.env.LENS_TRANSFER_INTERNAL_PORT ?? 4362);
const CONFIG_FILE = join(homedir(), ".config", "react-scan-lens", "transfer.json");
const OUTBOX_DIRECTORY = join(homedir(), ".cache", "lens-transfer", "outbox");
const PEER_PAGE = join(new URL(".", import.meta.url).pathname, "transfer-peer.html");
const PROGRESS_EVERY_MS = 250;
const MAX_ITEMS = 200;
// Wrong codes: after 5 in a minute nobody can try again for a minute (every peer arrives as 127.0.0.1 through the relay).
const PIN_TRIES = 5;
const PIN_LOCK_MS = 60_000;

// Received files land in Windows' Downloads/Lens when this is WSL, else ~/Descargas/Lens.
const defaultFolder = () => {
  if (IS_WINDOWS) return join(homedir(), "Downloads", "Lens");
  const windowsUser = existsSync("/mnt/c/Users") && readdirSync("/mnt/c/Users").find((name) => !["Public", "Default", "Default User", "All Users"].includes(name) && existsSync(`/mnt/c/Users/${name}/Downloads`));
  return windowsUser ? `/mnt/c/Users/${windowsUser}/Downloads/Lens` : join(homedir(), "Descargas", "Lens");
};
const readConfig = () => {
  try {
    return JSON.parse(readFileSync(CONFIG_FILE, "utf8"));
  } catch {
    return {};
  }
};
const config = { folder: defaultFolder(), ...readConfig() };

const state = {
  pin: "",
  key: "",
  peers: new Map(), // token → { id, name, device, joinedAt, lastSeen, streams:Set }
  items: [], // { id, direction:"in"|"out", name, size, received, state, at, peerId, peerName, to, path, downloads }
  failedPins: [],
  lockedUntil: 0,
};
let notifyLocal = () => {};

const newCode = () => {
  state.pin = String(randomInt(0, 1_000_000)).padStart(6, "0");
  state.key = randomBytes(16).toString("hex");
};

// ── Helpers ──────────────────────────────────────────────────────────────────────────────────────

const sendJson = (response, status, body) => {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  response.end(JSON.stringify(body));
};
const readJsonBody = (request) =>
  new Promise((resolveBody) => {
    const chunks = [];
    let size = 0;
    request.on("data", (chunk) => {
      size += chunk.length;
      if (size < 64 * 1024) chunks.push(chunk);
    });
    request.on("end", () => {
      try {
        resolveBody(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"));
      } catch {
        resolveBody({});
      }
    });
    request.on("error", () => resolveBody({}));
  });

// A name that is safe on Windows and Linux: no folders, no reserved characters, never empty.
const safeName = (raw) => {
  const cleaned = basename(String(raw ?? "").replace(/\\/g, "/"))
    .replace(/[\u0000-\u001f<>:"/\\|?*]/g, "_")
    .replace(/^[.\s]+|[.\s]+$/g, "")
    .slice(0, 180);
  return cleaned || "archivo";
};
// "foto.jpg" taken → "foto (2).jpg", never overwrite what's already there.
const freePath = (folder, name) => {
  const extension = extname(name);
  const stem = name.slice(0, name.length - extension.length);
  let candidate = join(folder, name);
  for (let index = 2; existsSync(candidate) || existsSync(`${candidate}.part`); index += 1) candidate = join(folder, `${stem} (${index})${extension}`);
  return candidate;
};
const deviceFrom = (userAgent = "") => {
  if (/iPhone/i.test(userAgent)) return "iPhone";
  if (/iPad/i.test(userAgent)) return "iPad";
  if (/Android/i.test(userAgent)) return "Android";
  if (/Windows/i.test(userAgent)) return "Windows";
  if (/Mac OS X|Macintosh/i.test(userAgent)) return "Mac";
  if (/Linux/i.test(userAgent)) return "Linux";
  return "Dispositivo";
};
const publicPeer = (peer) => ({ id: peer.id, name: peer.name, device: peer.device, joinedAt: peer.joinedAt, lastSeen: peer.lastSeen, online: peer.streams.size > 0 });
const publicItem = ({ path, ...item }) => item;
const peerById = (id) => [...state.peers.values()].find((peer) => peer.id === id);
const pushItem = (item) => {
  state.items.unshift(item);
  for (const old of state.items.splice(MAX_ITEMS)) if (old.direction === "out") rmSync(old.path, { force: true });
};
const updateItem = (item, changes) => {
  Object.assign(item, changes);
  notifyLocal({ action: "item", item: publicItem(item) });
};

// Live events for one peer (what it can download), or for all when `peer` is omitted.
const sendToPeers = (event, onlyPeerId = null) => {
  const payload = `data: ${JSON.stringify(event)}\n\n`;
  for (const peer of state.peers.values()) if (!onlyPeerId || peer.id === onlyPeerId) for (const stream of peer.streams) stream.write(payload);
};
const offersFor = (peer) => state.items.filter((item) => item.direction === "out" && item.state === "listo" && (item.to === "all" || item.to === peer.id)).map(publicItem);

// Streams a request body to `target` (through a .part file), reporting progress; resolves with the bytes written.
const receiveBody = (request, target, onProgress) =>
  new Promise((resolveWrite, rejectWrite) => {
    const partial = `${target}.part`;
    const output = createWriteStream(partial);
    let written = 0;
    let lastReport = 0;
    let failed = false;
    request.on("data", (chunk) => {
      written += chunk.length;
      const now = Date.now();
      if (now - lastReport > PROGRESS_EVERY_MS) {
        lastReport = now;
        onProgress(written);
      }
    });
    const fail = (error) => {
      if (failed) return;
      failed = true;
      output.destroy();
      rmSync(partial, { force: true });
      rejectWrite(error);
    };
    request.on("aborted", () => fail(new Error("Se cortó la conexión")));
    request.on("error", fail);
    output.on("error", fail);
    output.on("finish", () => {
      if (failed) return;
      if (!request.complete) return fail(new Error("Se cortó la conexión"));
      renameSync(partial, target);
      resolveWrite(written);
    });
    request.pipe(output);
  });

// ── Network: the LAN address and whether Windows already forwards the port ────────────────────────

let networkCache = { at: 0, value: null };
const parseIpconfig = (text) => {
  // Blocks per adapter; the LAN one is the one with an IPv4 and a default gateway.
  const blocks = text.split(/\r?\n(?=\S)/);
  const found = [];
  for (const block of blocks) {
    const ip = /IPv4[^:]*:\s*([\d.]+)/i.exec(block)?.[1];
    // The gateway may list an IPv6 first and its IPv4 on the next, indented line.
    const gatewayLines = /(Default Gateway|Puerta de enlace predeterminada)[^:]*:([^\r\n]*(?:\r?\n {20,}[^\r\n]*)*)/i.exec(block)?.[2] ?? "";
    const gateway = /\d+\.\d+\.\d+\.\d+/.exec(gatewayLines)?.[0];
    const name = block.split(/\r?\n/)[0].replace(/:\s*$/, "").trim();
    if (ip && !/vEthernet|WSL|VirtualBox|VMware/i.test(name)) found.push({ ip, name, gateway: gateway ?? null });
  }
  return found.sort((a, b) => Number(Boolean(b.gateway)) - Number(Boolean(a.gateway)));
};
// Native Linux: the LAN is the interface of the default route (docker/bridge addresses never qualify).
const linuxAddresses = async () => {
  const route = await run("ip", ["-4", "route", "show", "default"], { timeout: 4000 }).then((result) => result.stdout).catch(() => "");
  const gateway = /via ([\d.]+)/.exec(route)?.[1] ?? null;
  const device = /dev (\S+)/.exec(route)?.[1] ?? null;
  const found = [];
  for (const [name, entries] of Object.entries(networkInterfaces())) {
    if (/^(lo|docker|br-|veth|lxc|virbr|tun|tap|wg)/.test(name)) continue;
    for (const entry of entries ?? []) if (entry.family === "IPv4" && !entry.internal) found.push({ ip: entry.address, name, gateway: name === device ? gateway : null });
  }
  return found.sort((a, b) => Number(Boolean(b.gateway)) - Number(Boolean(a.gateway)));
};
export const transferNetwork = async ({ fresh = false } = {}) => {
  if (!fresh && networkCache.value && Date.now() - networkCache.at < 30_000) return networkCache.value;
  const [ipconfig, proxy, firewall] = await Promise.all([
    run("ipconfig.exe", [], { encoding: "latin1", timeout: 8000 }).then((result) => result.stdout).catch(() => ""),
    run("netsh.exe", ["interface", "portproxy", "show", "v4tov4"], { encoding: "latin1", timeout: 8000 }).then((result) => result.stdout).catch(() => null),
    run("powershell.exe", ["-NoProfile", "-Command", "(Get-NetFirewallRule -DisplayName 'Lens Transferir' -ErrorAction SilentlyContinue | Where-Object Enabled -eq 'True' | Measure-Object).Count"], { timeout: 15000 }).then((result) => Number(result.stdout.trim()) > 0).catch(() => null),
  ]);
  const isWindows = proxy !== null;
  const addresses = isWindows ? parseIpconfig(ipconfig) : await linuxAddresses();
  const proxyReady = isWindows ? new RegExp(`\\b${PUBLIC_PORT}\\b[^\\n]*127\\.0\\.0\\.1[^\\n]*\\b${INTERNAL_PORT}\\b`).test(proxy) : true;
  const value = {
    isWindows,
    lanIp: addresses[0]?.ip ?? null,
    addresses,
    proxyReady,
    firewallReady: isWindows ? firewall === true : true,
    setup: [
      `netsh interface portproxy add v4tov4 listenaddress=0.0.0.0 listenport=${PUBLIC_PORT} connectaddress=127.0.0.1 connectport=${INTERNAL_PORT}`,
      `New-NetFirewallRule -DisplayName 'Lens Transferir' -Direction Inbound -Protocol TCP -LocalPort ${PUBLIC_PORT} -Action Allow -Profile Private,Domain`,
    ],
    undo: [`netsh interface portproxy delete v4tov4 listenaddress=0.0.0.0 listenport=${PUBLIC_PORT}`, "Remove-NetFirewallRule -DisplayName 'Lens Transferir'"],
  };
  networkCache = { at: Date.now(), value };
  return value;
};

// ── Who else is on the network: a ping sweep of the /24 from WSL (Windows routes it, so its neighbor table fills),
// then Windows' neighbor table for the MACs, and a few TCP probes to guess what each one is. Names don't resolve on a
// home network (no reverse DNS, NetBIOS takes 20 s), so the kind is a guess and you can name each device yourself. ──

const PROBES = [
  { port: PUBLIC_PORT, tag: "lens" },
  { port: 445, tag: "windows" },
  { port: 62078, tag: "apple-mobile" },
  { port: 548, tag: "mac" },
  { port: 22, tag: "ssh" },
  { port: 80, tag: "web" },
];
const scan = { running: null, at: 0, devices: [] };

const pingHost = (ip) =>
  new Promise((resolvePing) => execFile("ping", ["-c1", "-W1", ip], (error) => resolvePing(!error)));
const probePort = (ip, port, timeout = 700) =>
  new Promise((resolveProbe) => {
    const socket = new Socket();
    const finish = (isOpen) => {
      socket.destroy();
      resolveProbe(isOpen);
    };
    socket.setTimeout(timeout);
    socket.once("connect", () => finish(true));
    socket.once("timeout", () => finish(false));
    socket.once("error", () => finish(false));
    socket.connect(port, ip);
  });
const inBatches = async (items, size, work) => {
  const results = [];
  for (let index = 0; index < items.length; index += size) results.push(...(await Promise.all(items.slice(index, index + size).map(work))));
  return results;
};
// A MAC with the "locally administered" bit is a randomized one: what phones and tablets use on wifi.
const isPrivateMac = (mac) => /^.[26ae]/i.test(mac ?? "");
const guessKind = ({ isSelf, isGateway, tags, mac }) => {
  if (isSelf) return { kind: "self", label: "Esta PC" };
  if (isGateway) return { kind: "router", label: "Router" };
  if (tags.includes("apple-mobile")) return { kind: "phone", label: "iPhone o iPad" };
  if (tags.includes("windows")) return { kind: "pc", label: "PC con Windows" };
  if (tags.includes("mac")) return { kind: "pc", label: "Mac" };
  if (isPrivateMac(mac)) return { kind: "phone", label: "Celular" };
  if (tags.includes("ssh")) return { kind: "pc", label: "Linux o servidor" };
  if (tags.includes("web")) return { kind: "device", label: "Equipo con panel web" };
  return { kind: "device", label: "Equipo" };
};
const neighborTable = async (prefix) => {
  if (!(await transferNetwork()).isWindows) {
    const { stdout } = await run("ip", ["-4", "neigh", "show"], { timeout: 4000 }).catch(() => ({ stdout: "" }));
    return new Map([...stdout.matchAll(/^([\d.]+) .*lladdr ([0-9a-f:]+) (?!FAILED)/gim)].filter(([, ip]) => ip.startsWith(`${prefix}.`)).map(([, ip, mac]) => [ip, mac]));
  }
  const command = `Get-NetNeighbor -AddressFamily IPv4 | Where-Object { $_.IPAddress -like '${prefix}.*' -and $_.State -ne 'Unreachable' -and $_.State -ne 'Permanent' } | ForEach-Object { $_.IPAddress + '|' + $_.LinkLayerAddress }`;
  const { stdout } = await run("powershell.exe", ["-NoProfile", "-Command", command], { timeout: 15000 }).catch(() => ({ stdout: "" }));
  return new Map(stdout.trim().split(/\r?\n/).filter(Boolean).map((line) => line.split("|")).filter(([, mac]) => mac && mac !== "00-00-00-00-00-00"));
};
const runScan = async () => {
  const network = await transferNetwork();
  const lan = network.addresses[0];
  if (!lan) throw new Error("No encontré la red de esta PC");
  const prefix = lan.ip.split(".").slice(0, 3).join(".");
  const candidates = Array.from({ length: 254 }, (_, index) => `${prefix}.${index + 1}`);
  const alive = new Set((await inBatches(candidates, 128, async (ip) => ((await pingHost(ip)) ? ip : null))).filter(Boolean));
  const neighbors = await neighborTable(prefix);
  // Some devices don't answer ping but Windows saw them recently.
  for (const ip of neighbors.keys()) alive.add(ip);
  alive.add(lan.ip);
  const ips = [...alive].sort((a, b) => Number(a.split(".")[3]) - Number(b.split(".")[3]));
  const devices = await inBatches(ips, 32, async (ip) => {
    const isSelf = ip === lan.ip;
    const tags = isSelf ? [] : (await Promise.all(PROBES.map(async ({ port, tag }) => ((await probePort(ip, port)) ? tag : null)))).filter(Boolean);
    const mac = neighbors.get(ip)?.toUpperCase().replace(/-/g, ":") ?? null;
    const { kind, label } = guessKind({ isSelf, isGateway: ip === lan.gateway, tags, mac });
    const key = mac ?? ip;
    return { key, ip, mac, kind, label, name: config.names?.[key] ?? null, hasLens: tags.includes("lens"), isSelf, privateMac: isPrivateMac(mac) };
  });
  return devices;
};
export const scanNetwork = () => {
  scan.running ??= runScan()
    .then((devices) => {
      Object.assign(scan, { devices, at: Date.now(), error: null });
      return devices;
    })
    .catch((error) => {
      scan.error = error.message;
      return scan.devices;
    })
    .finally(() => {
      scan.running = null;
      notifyLocal({ action: "devices" });
    });
  return scan.running;
};
const scanState = () => ({ scanning: Boolean(scan.running), at: scan.at, error: scan.error ?? null, devices: scan.devices.map((device) => ({ ...device, name: config.names?.[device.key] ?? null })) });
const saveConfig = () => {
  mkdirSync(join(homedir(), ".config", "react-scan-lens"), { recursive: true });
  writeFileSync(CONFIG_FILE, `${JSON.stringify({ folder: config.folder, names: config.names ?? {} }, null, 2)}\n`);
};

// ── State for Workspaces' surface ────────────────────────────────────────────────────────────────

export const transferState = async ({ fresh = false } = {}) => {
  const network = await transferNetwork({ fresh });
  const host = network.lanIp ?? "localhost";
  const url = `http://${host}:${PUBLIC_PORT}`;
  const link = `${url}/?k=${state.key}`;
  return {
    url,
    link,
    pin: state.pin,
    network,
    folder: config.folder,
    peers: [...state.peers.values()].map(publicPeer),
    items: state.items.map(publicItem),
    lan: scanState(),
  };
};

// ── Workspaces' own API (/api/transfer…, on 127.0.0.1:4360) ──────────────────────────────────────

export const handleTransferApi = async (request, response, url, parts, method) => {
  if (parts.length === 2 && method === "GET") return sendJson(response, 200, await transferState({ fresh: url.searchParams.has("fresh") }));

  // Send a file from here: streamed into the outbox, then offered to one device or all of them.
  if (parts[2] === "send" && method === "POST") {
    const to = url.searchParams.get("to") || "all";
    if (to !== "all" && !peerById(to)) return sendJson(response, 404, { error: "Ese dispositivo ya no está conectado" });
    const name = safeName(url.searchParams.get("name"));
    const size = Number(url.searchParams.get("size")) || 0;
    mkdirSync(OUTBOX_DIRECTORY, { recursive: true });
    const id = randomUUID();
    const item = { id, direction: "out", name, size, received: 0, state: "subiendo", at: Date.now(), to, peerName: to === "all" ? "Todos" : peerById(to).name, path: join(OUTBOX_DIRECTORY, id), downloads: 0 };
    pushItem(item);
    notifyLocal({ action: "item", item: publicItem(item) });
    try {
      const written = await receiveBody(request, item.path, (bytes) => updateItem(item, { received: bytes }));
      updateItem(item, { received: written, size: written, state: "listo" });
      sendToPeers({ type: "offer", item: publicItem(item) }, to === "all" ? null : to);
      return sendJson(response, 200, publicItem(item));
    } catch (error) {
      updateItem(item, { state: "error", error: error.message });
      return sendJson(response, 500, { error: error.message });
    }
  }

  // The network scan: starts it (answering right away) and the result arrives as a "devices" event.
  if (parts[2] === "scan" && method === "POST") {
    void scanNetwork();
    return sendJson(response, 200, scanState());
  }
  if (parts[2] === "devices" && parts[3] && method === "PUT") {
    const { name } = await readJsonBody(request);
    const key = decodeURIComponent(parts[3]);
    config.names = { ...(config.names ?? {}) };
    if (String(name ?? "").trim()) config.names[key] = String(name).trim().slice(0, 40);
    else delete config.names[key];
    saveConfig();
    return sendJson(response, 200, scanState());
  }

  // New code and key: every connected device is let go and has to join again.
  if (parts[2] === "code" && method === "POST") {
    newCode();
    sendToPeers({ type: "kicked" });
    for (const peer of state.peers.values()) for (const stream of peer.streams) stream.end();
    state.peers.clear();
    notifyLocal({ action: "peers" });
    return sendJson(response, 200, await transferState());
  }

  if (parts[2] === "peers" && parts[3] && method === "DELETE") {
    const entry = [...state.peers.entries()].find(([, peer]) => peer.id === parts[3]);
    if (entry) {
      sendToPeers({ type: "kicked" }, entry[1].id);
      for (const stream of entry[1].streams) stream.end();
      state.peers.delete(entry[0]);
      notifyLocal({ action: "peers" });
    }
    return sendJson(response, 200, { ok: true });
  }

  if (parts[2] === "items" && parts[3] && method === "DELETE") {
    const index = state.items.findIndex((item) => item.id === parts[3]);
    if (index >= 0) {
      const [item] = state.items.splice(index, 1);
      if (item.direction === "out") {
        rmSync(item.path, { force: true });
        sendToPeers({ type: "offer-removed", id: item.id });
      }
      notifyLocal({ action: "removed", id: item.id });
    }
    return sendJson(response, 200, { ok: true });
  }

  if (parts[2] === "folder" && method === "PUT") {
    const { folder } = await readJsonBody(request);
    const target = String(folder ?? "").trim();
    if (!target.startsWith("/")) return sendJson(response, 400, { error: "Usa una ruta absoluta" });
    try {
      mkdirSync(target, { recursive: true });
    } catch (error) {
      return sendJson(response, 400, { error: `No se pudo crear la carpeta: ${error.message}` });
    }
    config.folder = target;
    saveConfig();
    return sendJson(response, 200, { folder: target });
  }

  // Opens the folder (or shows a received file selected) in Windows' Explorer, or the Linux file manager.
  if (parts[2] === "open" && method === "POST") {
    const { id } = await readJsonBody(request);
    const item = id ? state.items.find((entry) => entry.id === id && entry.direction === "in") : null;
    const target = item?.path && existsSync(item.path) ? item.path : config.folder;
    mkdirSync(config.folder, { recursive: true });
    try {
      const windowsPath = IS_WINDOWS ? target : (await run("wslpath", ["-w", target])).stdout.trim();
      // explorer.exe always exits with 1, so its result says nothing.
      await run("explorer.exe", target === config.folder ? [windowsPath] : [`/select,${windowsPath}`]).catch(() => {});
    } catch {
      await run("xdg-open", [config.folder]).catch(() => {});
    }
    return sendJson(response, 200, { ok: true });
  }

  return sendJson(response, 404, { error: "No existe" });
};

// ── The peers' server (127.0.0.1:4362, reached from the LAN through Windows' port 4361) ───────────

const peerFrom = (request, url) => state.peers.get(request.headers["x-transfer-token"] || url.searchParams.get("t") || "");

const handlePeer = async (request, response) => {
  const url = new URL(request.url ?? "/", "http://localhost");
  const method = request.method ?? "GET";

  if (url.pathname === "/" && method === "GET") {
    response.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer" });
    return createReadStream(PEER_PAGE).pipe(response);
  }
  if (url.pathname === "/favicon.ico") return response.writeHead(204).end();

  if (url.pathname === "/api/join" && method === "POST") {
    const { pin, key, name, token } = await readJsonBody(request);
    const existing = token && state.peers.get(token);
    if (existing) return sendJson(response, 200, { token, peer: publicPeer(existing) });
    const now = Date.now();
    if (now < state.lockedUntil) return sendJson(response, 429, { error: "Demasiados intentos. Espera un minuto." });
    const isValid = (key && key === state.key) || (pin && String(pin).replace(/\D/g, "") === state.pin);
    if (!isValid) {
      state.failedPins = [...state.failedPins.filter((at) => now - at < 60_000), now];
      if (state.failedPins.length >= PIN_TRIES) {
        state.lockedUntil = now + PIN_LOCK_MS;
        state.failedPins = [];
      }
      return sendJson(response, 401, { error: key ? "Este link ya no sirve. Pide el código nuevo." : "Código incorrecto" });
    }
    const device = deviceFrom(request.headers["user-agent"]);
    const peer = { id: randomUUID().slice(0, 8), name: String(name ?? "").trim().slice(0, 40) || device, device, joinedAt: now, lastSeen: now, streams: new Set() };
    const newToken = randomBytes(24).toString("hex");
    state.peers.set(newToken, peer);
    notifyLocal({ action: "joined", peer: publicPeer(peer) });
    return sendJson(response, 200, { token: newToken, peer: publicPeer(peer) });
  }

  const peer = peerFrom(request, url);
  if (!peer) return sendJson(response, 401, { error: "Vuelve a conectarte con el código" });
  peer.lastSeen = Date.now();

  if (url.pathname === "/api/events" && method === "GET") {
    response.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store", Connection: "keep-alive" });
    response.write(`data: ${JSON.stringify({ type: "hello", peer: publicPeer(peer), offers: offersFor(peer) })}\n\n`);
    const wasOnline = peer.streams.size > 0;
    peer.streams.add(response);
    if (!wasOnline) notifyLocal({ action: "peers" });
    const ping = setInterval(() => response.write(": ping\n\n"), 20_000);
    request.on("close", () => {
      clearInterval(ping);
      peer.streams.delete(response);
      if (!peer.streams.size) notifyLocal({ action: "peers" });
    });
    return;
  }

  if (url.pathname === "/api/upload" && method === "POST") {
    const name = safeName(url.searchParams.get("name"));
    const size = Number(url.searchParams.get("size")) || 0;
    mkdirSync(config.folder, { recursive: true });
    const target = freePath(config.folder, name);
    const item = { id: randomUUID(), direction: "in", name: basename(target), size, received: 0, state: "recibiendo", at: Date.now(), peerId: peer.id, peerName: peer.name, path: target };
    pushItem(item);
    notifyLocal({ action: "item", item: publicItem(item) });
    try {
      const written = await receiveBody(request, target, (bytes) => updateItem(item, { received: bytes }));
      updateItem(item, { received: written, size: written, state: "recibido" });
      notifyLocal({ action: "received", item: publicItem(item) });
      return sendJson(response, 200, { ok: true, name: item.name });
    } catch (error) {
      updateItem(item, { state: "error", error: error.message });
      if (!response.headersSent) return sendJson(response, 500, { error: error.message });
      return;
    }
  }

  const fileMatch = /^\/api\/file\/([\w-]+)$/.exec(url.pathname);
  if (fileMatch && method === "GET") {
    const item = state.items.find((entry) => entry.id === fileMatch[1] && entry.direction === "out" && entry.state === "listo" && (entry.to === "all" || entry.to === peer.id));
    if (!item || !existsSync(item.path)) return sendJson(response, 404, { error: "Ese archivo ya no está disponible" });
    const { size } = statSync(item.path);
    response.writeHead(200, {
      "Content-Type": "application/octet-stream",
      "Content-Length": size,
      "Content-Disposition": `attachment; filename="${item.name.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "")}"; filename*=UTF-8''${encodeURIComponent(item.name)}`,
      "Cache-Control": "no-store",
    });
    const stream = createReadStream(item.path);
    stream.pipe(response);
    stream.on("end", () => updateItem(item, { downloads: (item.downloads ?? 0) + 1 }));
    return;
  }

  return sendJson(response, 404, { error: "No existe" });
};

export const startTransferServer = ({ onEvent }) => {
  notifyLocal = (event) => onEvent({ type: "transfer", ...event });
  newCode();
  // Whatever was waiting to be sent before a restart can't be offered again (the list lives in memory).
  rmSync(OUTBOX_DIRECTORY, { recursive: true, force: true });
  for (const file of existsSync(config.folder) ? readdirSync(config.folder).filter((name) => name.endsWith(".part")) : []) unlinkSync(join(config.folder, file));
  const peerServer = () =>
    createServer((request, response) => {
      handlePeer(request, response).catch((error) => {
        console.error("[transferir]", error);
        if (!response.headersSent) sendJson(response, 500, { error: "Algo falló" });
        else response.end();
      });
    });
  peerServer()
    .on("error", (error) => console.error(`[transferir] no se pudo abrir el puerto ${INTERNAL_PORT}: ${error.message}`))
    .listen(INTERNAL_PORT, "127.0.0.1", () => console.log(`Transferir en http://127.0.0.1:${INTERNAL_PORT} (LAN: puerto ${PUBLIC_PORT})`));
  // Native Linux has no Windows in front forwarding the LAN port, so the peers' server listens on it directly.
  if (!existsSync("/proc/sys/fs/binfmt_misc/WSLInterop"))
    peerServer()
      .on("error", (error) => console.error(`[transferir] no se pudo abrir el puerto ${PUBLIC_PORT} en la red: ${error.message}`))
      .listen(PUBLIC_PORT, "0.0.0.0", () => console.log(`Transferir en la red: puerto ${PUBLIC_PORT}`));
};
