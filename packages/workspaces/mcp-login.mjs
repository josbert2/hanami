// Iniciar sesión en un conector MCP (Linear, Vercel, Sentry…) desde la UI, sin esperar a que el bot lo pida en medio de
// una corrida. Usa el login de Claude Code: `claude mcp login --no-browser <nombre>` dentro de una pseudo-terminal
// (`script`), que imprime la URL de autorización y espera el regreso en localhost. La UI abre esa URL en tu navegador
// y, al autorizar, Claude Code guarda el token en .credentials.json con la clave «<nombre>|<hash de type, url y
// headers>»: la misma que busca la corrida del bot, que le pasa el conector con ese nombre y esa URL.
// Claude Code solo hace login de servidores que tiene configurados, así que cada conector se registra en ámbito local
// de una carpeta propia (~/.config/react-scan-lens/mcp-login), fuera de tus proyectos.
import { spawn, execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, join } from "node:path";
import { promisify } from "node:util";
import { NoOwnLogin, startOwnLogin } from "./mcp-oauth.mjs";
import { profileEnv } from "./profiles.mjs";

const run = promisify(execFile);
const LOGIN_DIR = join(homedir(), ".config", "react-scan-lens", "mcp-login");
const NAME = /^[a-z0-9][a-z0-9_-]{0,40}$/i;
const URL_WAIT_MS = 20_000;
const LOGIN_LIMIT_MS = 10 * 60_000;
const OWN_REDIRECT = `http://localhost:${Number(process.env.LENS_WORKSPACES_PORT ?? 4360)}/api/mcp-oauth/callback`;

export class McpLoginError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

// El servidor no siempre arranca con ~/.local/bin en el PATH (ahí instala Claude Code): sin esto, «spawn claude ENOENT».
const claudeBin = () => {
  const folders = [...(process.env.PATH ?? "").split(delimiter), join(homedir(), ".local/bin"), "/usr/local/bin"];
  for (const folder of folders) if (folder && existsSync(join(folder, "claude"))) return join(folder, "claude");
  return "claude";
};

const env = () => ({ ...process.env, ...profileEnv() });
const configDir = () => profileEnv().CLAUDE_CONFIG_DIR ?? join(homedir(), ".claude");
const keyOf = (name, server) => `${name}|${createHash("sha256").update(JSON.stringify({ type: server.type ?? "http", url: server.url, headers: server.headers ?? {} })).digest("hex").slice(0, 16)}`;

// «ok» si Claude Code ya tiene un token para ese conector; «needed» si no. Los locales (con comando) no inician sesión.
export const mcpAuthState = (name, server) => {
  if (!server?.url) return null;
  try {
    const credentials = JSON.parse(readFileSync(join(configDir(), ".credentials.json"), "utf8"));
    return credentials.mcpOAuth?.[keyOf(name, server)]?.accessToken ? "ok" : "needed";
  } catch {
    return "needed";
  }
};

const register = async (name, server) => {
  mkdirSync(LOGIN_DIR, { recursive: true });
  await run(claudeBin(), ["mcp", "remove", "-s", "local", name], { cwd: LOGIN_DIR, env: env(), timeout: 20_000 }).catch(() => {});
  await run(claudeBin(), ["mcp", "add-json", "-s", "local", name, JSON.stringify({ type: server.type ?? "http", url: server.url, ...(server.headers ? { headers: server.headers } : {}) })], { cwd: LOGIN_DIR, env: env(), timeout: 20_000 });
};

// Un login a la vez: Claude Code espera el regreso siempre en el mismo puerto.
let current = null;

export const mcpLoginStatus = () => (current ? { name: current.name, status: current.status, error: current.error ?? null } : { name: null, status: "idle", error: null });

const ANSI = /\x1b\][^\x07\x1b]*(\x07|\x1b\\)|\x1b\[[0-9;?]*[a-zA-Z]/g;

export const startMcpLogin = async (name, server) => {
  if (!NAME.test(name)) throw new McpLoginError("Ese conector no tiene un nombre válido.");
  if (!server?.url) throw new McpLoginError("Este conector corre en local y no necesita iniciar sesión.");
  if (current?.status === "pending") current.child?.kill();
  // Primero el login propio (mcp-oauth.mjs), para que la app pida permiso a nombre de «Workspaces».
  try {
    const login = { name, child: null, status: "pending", output: "" };
    const result = await startOwnLogin({
      name,
      server,
      key: keyOf(name, server),
      credentialsFile: join(configDir(), ".credentials.json"),
      redirectUri: OWN_REDIRECT,
      onDone: (ok, error) => {
        if (current !== login) return;
        login.status = ok ? "ok" : "failed";
        if (error) login.error = error;
      },
    });
    current = login;
    return result;
  } catch (error) {
    if (!(error instanceof NoOwnLogin)) console.warn(`[mcp-login] login propio de ${name} falló, sigue con Claude Code:`, error);
  }
  await register(name, server);
  const child = spawn("script", ["-qfc", `"${claudeBin()}" mcp login --no-browser ${name}`, "/dev/null"], { cwd: LOGIN_DIR, env: env(), stdio: ["pipe", "pipe", "pipe"] });
  const login = { name, child, status: "pending", output: "" };
  current = login;
  const limit = setTimeout(() => child.kill(), LOGIN_LIMIT_MS);
  child.on("exit", (code) => {
    clearTimeout(limit);
    if (login.status !== "pending") return;
    login.status = code === 0 && mcpAuthState(name, server) === "ok" ? "ok" : "failed";
    if (login.status === "failed") login.error = /does not support|no.*oauth/i.test(login.output) ? "Este conector no tiene inicio de sesión: funciona tal cual." : "No se completó el inicio de sesión.";
  });
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      child.kill();
      reject(new McpLoginError("Claude Code no dio la URL para iniciar sesión.", 502));
    }, URL_WAIT_MS);
    const onData = (chunk) => {
      login.output += chunk.toString().replace(ANSI, "").replace(/\r/g, "");
      const url = /https:\/\/\S+redirect_uri=\S+/.exec(login.output)?.[0];
      if (url) {
        clearTimeout(timer);
        resolve({ url });
      } else if (/Couldn.t|Error|not found/i.test(login.output) && login.output.includes("\n")) {
        const line = login.output.split("\n").find((entry) => /Couldn.t|Error|not found/i.test(entry));
        if (line && !/Visit this URL/.test(login.output)) {
          clearTimeout(timer);
          child.kill();
          reject(new McpLoginError(line.trim().slice(0, 300), 502));
        }
      }
    };
    child.stdout.on("data", onData);
    child.stderr.on("data", onData);
    child.on("exit", () => {
      clearTimeout(timer);
      if (!/https:\/\/\S+redirect_uri=/.test(login.output)) reject(new McpLoginError(login.output.trim().split("\n").at(-1)?.slice(0, 300) || "Claude Code no pudo empezar el inicio de sesión.", 502));
    });
  });
};

export const mcpLogout = async (name, server) => {
  if (!NAME.test(name) || !server?.url) return;
  await register(name, server);
  await run(claudeBin(), ["mcp", "logout", name], { cwd: LOGIN_DIR, env: env(), timeout: 20_000 }).catch(() => {});
};
