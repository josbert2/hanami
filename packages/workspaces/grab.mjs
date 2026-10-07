// Copiar: section-grab (~/root/josbert.dev/section-grab) inside Workspaces. Its own server (API + built UI on :4477)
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

const isUp = () =>
  fetch(`${GRAB_URL}/api/categories`, { signal: AbortSignal.timeout(1500) })
    .then((response) => response.ok)
    .catch(() => false);

let starting = null;
// Up already, or started now (detached, so it outlives a Workspaces restart) and waited for.
export const ensureGrab = async () => {
  if (!existsSync(join(GRAB_DIR, "server", "index.js"))) return { ok: false, reason: `No encuentro section-grab en ${GRAB_DIR}` };
  if (await isUp()) return { ok: true, url: `http://localhost:${GRAB_PORT}`, dir: GRAB_DIR };
  if (!existsSync(join(GRAB_DIR, "ui", "dist", "index.html"))) return { ok: false, reason: "section-grab no tiene la interfaz compilada (ui/dist): corre «pnpm build» ahí una vez." };
  starting ??= (async () => {
    const child = spawn(process.execPath, ["server/index.js"], { cwd: GRAB_DIR, env: { ...process.env, PORT: String(GRAB_PORT) }, detached: true, stdio: "ignore" });
    child.unref();
    for (let attempt = 0; attempt < 30; attempt += 1) {
      if (await isUp()) return true;
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
    return false;
  })().finally(() => {
    starting = null;
  });
  return (await starting) ? { ok: true, url: `http://localhost:${GRAB_PORT}`, dir: GRAB_DIR, started: true } : { ok: false, reason: "section-grab no respondió al arrancar." };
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
