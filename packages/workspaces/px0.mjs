// px0 (https://px0.ai): a code navigator for the workspace's folder, opened full screen from the thread header. One
// px0 per folder, started on demand and closed after a while without use. px0 forbids being framed
// (`frame-ancestors 'none'`), so each one sits behind a tiny proxy on its own port that only drops that directive;
// px0 uses absolute paths (`<base href="/">`), which is why it can't live under a prefix of this server instead.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { request as httpRequest, createServer } from "node:http";
import { createServer as createNetServer } from "node:net";
import { homedir } from "node:os";
import { delimiter, join } from "node:path";

const HOST = "127.0.0.1";
const IDLE_MS = 30 * 60_000;
const IDLE_CHECK_MS = 60_000;
const READY_TIMEOUT_MS = 8000;
const READY_POLL_MS = 150;

const instances = new Map(); // folder → { child, proxy, port, lastUsed, ready }

export class Px0Error extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const findBinary = () => {
  const folders = [...(process.env.PATH ?? "").split(delimiter), join(homedir(), ".local/bin"), "/usr/local/bin"];
  for (const folder of folders) if (folder && existsSync(join(folder, "px0"))) return join(folder, "px0");
  return null;
};

const freePort = () =>
  new Promise((resolvePort, reject) => {
    const probe = createNetServer();
    probe.once("error", reject);
    probe.listen(0, HOST, () => {
      const { port } = probe.address();
      probe.close(() => resolvePort(port));
    });
  });

const isUp = (port) =>
  new Promise((resolveUp) => {
    const probe = httpRequest({ host: HOST, port, path: "/", method: "HEAD", timeout: 500 }, (response) => {
      response.resume();
      resolveUp(true);
    });
    probe.on("error", () => resolveUp(false));
    probe.on("timeout", () => probe.destroy());
    probe.end();
  });

const waitUntilUp = async (port, child) => {
  const deadline = Date.now() + READY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Px0Error(500, "px0 se cerró al arrancar");
    if (await isUp(port)) return;
    await new Promise((wait) => setTimeout(wait, READY_POLL_MS));
  }
  throw new Px0Error(504, "px0 no respondió a tiempo");
};

const withoutFrameBlock = (csp) =>
  String(csp)
    .split(";")
    .filter((directive) => !/^\s*frame-ancestors\b/i.test(directive))
    .join(";");

const startProxy = (instance, targetPort) =>
  new Promise((resolveProxy, reject) => {
    const proxy = createServer((request, response) => {
      instance.lastUsed = Date.now();
      // px0 checks that Origin matches its own address, so the request arrives as if it came from px0 itself.
      const target = `${HOST}:${targetPort}`;
      const headers = { ...request.headers, host: target };
      if (headers.origin) headers.origin = `http://${target}`;
      if (headers.referer) headers.referer = headers.referer.replace(/^https?:\/\/[^/]+/, `http://${target}`);
      const upstream = httpRequest({ host: HOST, port: targetPort, path: request.url, method: request.method, headers }, (reply) => {
        const headers = { ...reply.headers };
        delete headers["x-frame-options"];
        if (headers["content-security-policy"]) headers["content-security-policy"] = withoutFrameBlock(headers["content-security-policy"]);
        response.writeHead(reply.statusCode ?? 502, headers);
        reply.pipe(response);
      });
      upstream.on("error", () => {
        if (!response.headersSent) response.writeHead(502);
        response.end();
      });
      // SSE streams stay open: when the iframe goes away, drop the upstream side too.
      response.on("close", () => upstream.destroy());
      request.pipe(upstream);
    });
    proxy.once("error", reject);
    proxy.listen(0, HOST, () => resolveProxy(proxy));
  });

const shutDown = (instance) => {
  instance.proxy?.close();
  instance.proxy?.closeAllConnections?.();
  if (instance.child.exitCode === null) instance.child.kill("SIGTERM");
};

const stopInstance = (folder) => {
  const instance = instances.get(folder);
  if (!instance || instance.pending) return;
  instances.delete(folder);
  shutDown(instance);
};

const launch = async (folder) => {
  const binary = findBinary();
  if (!binary) throw new Px0Error(404, "px0 no está instalado. Instálalo con: curl -fsSL https://px0.ai/install.sh | sh");
  const port = await freePort();
  const child = spawn(binary, ["-no-open", "-no-telemetry", "-quiet", "-host", HOST, "-port", String(port), folder], { cwd: folder, stdio: "ignore" });
  const instance = { child, proxy: null, port: null, lastUsed: Date.now() };
  child.on("exit", () => {
    if (instances.get(folder) === instance) stopInstance(folder);
  });
  try {
    await waitUntilUp(port, child);
    instance.proxy = await startProxy(instance, port);
    instance.port = instance.proxy.address().port;
    return instance;
  } catch (error) {
    shutDown(instance);
    throw error;
  }
};

// Returns the address to frame. Concurrent opens of the same folder share one launch.
export const openPx0 = async (folder) => {
  if (!existsSync(folder)) throw new Px0Error(404, "La carpeta del workspace no existe");
  let instance = instances.get(folder);
  if (!instance) {
    const starting = launch(folder);
    instances.set(folder, { pending: starting });
    try {
      instance = await starting;
      instances.set(folder, instance);
    } catch (error) {
      instances.delete(folder);
      throw error;
    }
  } else if (instance.pending) instance = await instance.pending;
  instance.lastUsed = Date.now();
  return { port: instance.port, url: `http://${HOST}:${instance.port}/` };
};

export const closePx0 = (folder) => stopInstance(folder);
export const closeAllPx0 = () => {
  for (const folder of [...instances.keys()]) stopInstance(folder);
};

setInterval(() => {
  for (const [folder, instance] of instances) if (!instance.pending && Date.now() - instance.lastUsed > IDLE_MS) stopInstance(folder);
}, IDLE_CHECK_MS).unref();
