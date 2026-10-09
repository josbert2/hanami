// Copiar: section-grab (~/dev/section-grab) inside Workspaces. Its own server (API on :4477, UI built or on Vite :4478)
// does the grabbing; Workspaces starts it when the view opens and adds what only Workspaces can do: port a copied
// section to a workspace — its PORT.md, distilled with that project's design tokens, lands on the workspace's board
// as a pedido (and, if you want, goes straight to Claude).
import { execFile, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
// Where section-grab lives: SECTION_GRAB_DIR, or the first of the usual places that exists on this machine.
const GRAB_DIR_CANDIDATES = [join(homedir(), "root", "josbert.dev", "section-grab"), join(homedir(), "dev", "section-grab")];
export const GRAB_DIR = process.env.SECTION_GRAB_DIR ?? GRAB_DIR_CANDIDATES.find((dir) => existsSync(dir)) ?? GRAB_DIR_CANDIDATES[0];
// The console version of section-grab (pasted in DevTools where the normal grab can't reach), served to «Script de consola».
const CONSOLE_SCRIPT_FILE = join(GRAB_DIR, "grab-consola.js");
export const readConsoleScript = () => {
  if (!existsSync(CONSOLE_SCRIPT_FILE)) return { ok: false, reason: `No encuentro el script en ${CONSOLE_SCRIPT_FILE}` };
  const code = readFileSync(CONSOLE_SCRIPT_FILE, "utf8");
  return { ok: true, code, lines: code.split("\n").length, bytes: Buffer.byteLength(code), updated: statSync(CONSOLE_SCRIPT_FILE).mtimeMs };
};
export const GRAB_PORT = Number(process.env.SECTION_GRAB_PORT ?? 4477);
const GRAB_URL = `http://127.0.0.1:${GRAB_PORT}`;
const PORTS_DIRECTORY = join(homedir(), ".cache", "react-scan-lens", "grab-ports");
// Where a project usually keeps its design tokens, in the order they are tried.
const TOKEN_FILES = ["src/index.css", "src/styles/globals.css", "src/app/globals.css", "app/globals.css", "styles/globals.css", "resources/css/app.css", "frontend/src/index.css", "src/styles.css"];

const respondsAt = (url) =>
  fetch(url, { signal: AbortSignal.timeout(1500) })
    .then((response) => response.ok)
    .catch(() => false);
const isUp = () => respondsAt(`${GRAB_URL}/api/categories`);
// Without a built UI (ui/dist) the interface runs from its Vite dev server, which proxies /api to the grab server.
const GRAB_DEV_PORT = Number(process.env.SECTION_GRAB_DEV_PORT ?? 4478);
const isDevUiUp = () => respondsAt(`http://127.0.0.1:${GRAB_DEV_PORT}/`);

// Detached, so it outlives a Workspaces restart; waited for until it answers.
const startDetached = async (args, isReady) => {
  const child = spawn(process.execPath, args, { cwd: GRAB_DIR, env: { ...process.env, PORT: String(GRAB_PORT) }, detached: true, stdio: "ignore" });
  child.unref();
  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (await isReady()) return true;
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  return false;
};

let starting = null;
// The grab server up, plus its dev UI when there is no build; started now if they aren't running.
export const ensureGrab = async () => {
  if (!existsSync(join(GRAB_DIR, "server", "index.js"))) return { ok: false, reason: `No encuentro section-grab en ${GRAB_DIR}` };
  const hasBuiltUi = existsSync(join(GRAB_DIR, "ui", "dist", "index.html"));
  const uiUrl = `http://localhost:${hasBuiltUi ? GRAB_PORT : GRAB_DEV_PORT}`;
  if ((await isUp()) && (hasBuiltUi || (await isDevUiUp()))) return { ok: true, url: uiUrl, dir: GRAB_DIR };
  if (!hasBuiltUi && !existsSync(join(GRAB_DIR, "node_modules", "vite", "bin", "vite.js"))) return { ok: false, reason: `section-grab no tiene sus dependencias: corre «pnpm install» en ${GRAB_DIR}.` };
  starting ??= (async () => {
    const isApiUp = (await isUp()) || (await startDetached(["server/index.js"], isUp));
    if (!isApiUp) return false;
    return hasBuiltUi || (await isDevUiUp()) || startDetached(["node_modules/vite/bin/vite.js"], isDevUiUp);
  })().finally(() => {
    starting = null;
  });
  return (await starting) ? { ok: true, url: uiUrl, dir: GRAB_DIR, started: true } : { ok: false, reason: "section-grab no respondió al arrancar." };
};

export const tokensFileFor = (workspacePath) => TOKEN_FILES.map((file) => join(workspacePath, file)).find((file) => existsSync(file)) ?? null;

// PORT.md for one copied section, with the workspace's tokens when it has them. Saved next to the other ports so
// the pedido can point to it instead of carrying 8 KB of text.
export const portSection = async ({ project, section, workspacePath }) => {
  if (!/^[\w.-]+$/.test(project) || !/^[\w.-]+$/.test(section)) throw new Error("Proyecto o sección con un nombre raro");
  const tokens = workspacePath ? tokensFileFor(workspacePath) : null;
  const args = ["bin/grab.js", "port", `${project}/${section}`, "--stdout", ...(tokens ? ["--tokens", tokens] : [])];
  const { stdout } = await run(process.execPath, args, { cwd: GRAB_DIR, maxBuffer: 8 * 1024 * 1024, timeout: 60_000 });
  mkdirSync(PORTS_DIRECTORY, { recursive: true });
  const file = join(PORTS_DIRECTORY, `${project}--${section}.md`);
  writeFileSync(file, stdout);
  return { file, tokens, sectionDir: join(GRAB_DIR, "projects", project, section), size: Buffer.byteLength(stdout) };
};

// The console version of section-grab (consola/grab-consola.js): pasted in DevTools on any page, it lets you pick a
// section and downloads it as a ZIP. Served as text so the Copiar view can show it and copy it to the clipboard.
export const consoleScript = () => {
  const file = join(GRAB_DIR, "consola", "grab-consola.js");
  if (!existsSync(file)) return { ok: false, reason: `No encuentro ${file}` };
  const code = readFileSync(file, "utf8");
  return { ok: true, file, code, bytes: Buffer.byteLength(code), lines: code.split("\n").length, updated: statSync(file).mtime.toISOString() };
};
