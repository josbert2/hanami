// Code Mode for a bot (the idea of developers.cloudflare.com/agents/tools/codemode, run locally): instead of one tool
// call per step, the model gets a single tool, `ejecutar`, and writes a short async program against a typed API. It
// runs in codemode-sandbox.mjs with no network, files, processes or environment; each API call comes back here, where
// it is checked against the bot's folder. Loops, filters and what the chats say stay inside the program: only what it
// returns reaches the model.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { createSdkMcpServer, tool } from "@anthropic-ai/claude-agent-sdk";
import { SKILLS } from "./bot-prompts.mjs";

const { z } = await import(createRequire(import.meta.resolve("@anthropic-ai/claude-agent-sdk")).resolve("zod"));

const SANDBOX_PATH = join(dirname(fileURLToPath(import.meta.url)), "codemode-sandbox.mjs");
const RUN_TIMEOUT_MS = Number(process.env.CODEMODE_TIMEOUT_MS) || 60_000;
const MAX_CALLS = 300;
// What a program returns is clipped here: Code Mode pays off when the filtering happens inside the program, so a
// result this size is the hint to return less (counts, matching lines) rather than whole files or chats.
const MAX_RESULT_CHARS = 8_000;
const MESSAGE_CHARS = 1500;
const TOOL_INPUT_CHARS = 160;
const DAY_MS = 86_400_000;
const REFERENCES_URL = process.env.MOBBIN_MCP_URL ?? "http://127.0.0.1:3031/mcp";

// What the bot may read and write in its folder: its memory and its own skills. The ones Workspaces gives every bot
// (bot-prompts.mjs SKILLS) and SOUL.md, AGENTS.md, CLAUDE.md are read-only.
const READABLE = /^(MEMORY\.md|SOUL\.md|AGENTS\.md|CLAUDE\.md|memory\/[a-z0-9-]+\.md|referencias\/[a-z0-9-]+\.md|\.claude\/skills\/[a-z0-9-]+\/SKILL\.md)$/;
const WRITABLE = /^(MEMORY\.md|memory\/[a-z0-9-]+\.md|referencias\/[a-z0-9-]+\.md|\.claude\/skills\/([a-z0-9-]+)\/SKILL\.md)$/;

class CodemodeError extends Error {}

const checkedPath = (folder, path, pattern) => {
  const relativePath = normalize(String(path ?? "")).replace(/^\.\//, "");
  const match = pattern.exec(relativePath);
  if (!match) throw new CodemodeError(`No puedes usar «${path}»: solo MEMORY.md, memory/<tema>.md, referencias/<tema>.md y .claude/skills/<nombre>/SKILL.md`);
  if (pattern === WRITABLE && match[2] && SKILLS[match[2]]) throw new CodemodeError(`«${match[2]}» es una habilidad de Workspaces: no se cambia`);
  return join(folder, relativePath);
};

const textOf = (content) =>
  typeof content === "string"
    ? content
    : (content ?? [])
        .filter((block) => block.type === "text")
        .map((block) => block.text)
        .join("\n");

// A chat as the turns that matter: what the owner said, what the bot answered, the tools it used (in one line) and the
// tools that failed. Tool output is left out: it is most of a transcript and rarely what a summary needs.
const chatTurns = (path) => {
  const turns = [];
  for (const line of readFileSync(path, "utf8").split("\n")) {
    if (!line) continue;
    let entry;
    try {
      entry = JSON.parse(line);
    } catch {
      continue;
    }
    const content = entry.message?.content;
    const at = entry.timestamp ?? null;
    if (entry.type === "user" && typeof content === "string") turns.push({ rol: "dueño", texto: content.slice(0, MESSAGE_CHARS), fecha: at });
    if (entry.type === "user" && Array.isArray(content)) {
      for (const block of content) {
        if (block.type === "text") turns.push({ rol: "dueño", texto: block.text.slice(0, MESSAGE_CHARS), fecha: at });
        if (block.type === "tool_result" && block.is_error) turns.push({ rol: "error", texto: textOf(block.content).slice(0, MESSAGE_CHARS), fecha: at });
      }
    }
    if (entry.type === "assistant" && Array.isArray(content)) {
      for (const block of content) {
        if (block.type === "text" && block.text.trim()) turns.push({ rol: "bot", texto: block.text.slice(0, MESSAGE_CHARS), fecha: at });
        if (block.type === "tool_use") turns.push({ rol: "herramienta", texto: `${block.name}: ${JSON.stringify(block.input).slice(0, TOOL_INPUT_CHARS)}`, fecha: at });
      }
    }
  }
  return turns;
};

const askReferences = async (name, args) => {
  const response = await fetch(REFERENCES_URL, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
  });
  const body = await response.text();
  const data = JSON.parse(body.split("\n").find((line) => line.startsWith("data:"))?.slice(5) ?? body);
  if (data.error || data.result?.isError) throw new CodemodeError(data.error?.message ?? data.result?.content?.[0]?.text ?? "La biblioteca de pantallas falló");
  return JSON.parse(data.result?.content?.[0]?.text ?? "{}");
};
const asScreen = (item) => ({ id: item.id, app: item.app, plataforma: item.platform, categoria: item.category, tipo: item.screen_type, titulo: item.title, flujo: item.flow, paso: item.flow_step, elementos: item.ui_elements ?? [], imagen: item.image_url });
const REFERENCE_FILTERS = { plataforma: "platform", categoria: "category", tipo: "screen_type", flujo: "flow", elemento: "element", app: "app" };
const referenceArgs = (options) => Object.fromEntries(Object.entries(REFERENCE_FILTERS).flatMap(([ours, theirs]) => (options[ours] ? [[theirs, String(options[ours])]] : [])));

// The API a bot's program sees, bound to its folder and its chats (the .jsonl of its folder in ~/.claude/projects).
export const botApi = ({ folder, chatsDirectory }) => ({
  "chats.listar": ({ dias = 7 } = {}) => {
    if (!existsSync(chatsDirectory)) return [];
    const since = Date.now() - dias * DAY_MS;
    return readdirSync(chatsDirectory)
      .filter((name) => name.endsWith(".jsonl"))
      .map((name) => ({ name, mtime: statSync(join(chatsDirectory, name)).mtimeMs }))
      .filter(({ mtime }) => mtime >= since)
      .sort((first, second) => second.mtime - first.mtime)
      .map(({ name, mtime }) => {
        const turns = chatTurns(join(chatsDirectory, name));
        return { id: name.replace(/\.jsonl$/, ""), fecha: new Date(mtime).toISOString(), titulo: turns.find((turn) => turn.rol === "dueño")?.texto.slice(0, 120) ?? "", turnos: turns.length };
      });
  },
  // Only what the owner said and what failed, unless asked for more: that is what a summary of the week needs.
  "chats.leer": (id, { roles = ["dueño", "error"] } = {}) => {
    if (!/^[0-9a-f-]{36}$/.test(String(id))) throw new CodemodeError("Ese id de chat no existe");
    const path = join(chatsDirectory, `${id}.jsonl`);
    if (!existsSync(path)) throw new CodemodeError("Ese id de chat no existe");
    return chatTurns(path).filter((turn) => roles.includes(turn.rol));
  },
  "chats.buscar": (text, { dias = 7, roles = ["dueño", "bot", "herramienta", "error"] } = {}) => {
    const needle = String(text).toLocaleLowerCase();
    const since = Date.now() - dias * DAY_MS;
    if (!existsSync(chatsDirectory)) return [];
    return readdirSync(chatsDirectory)
      .filter((name) => name.endsWith(".jsonl") && statSync(join(chatsDirectory, name)).mtimeMs >= since)
      .flatMap((name) =>
        chatTurns(join(chatsDirectory, name))
          .filter((turn) => roles.includes(turn.rol) && turn.texto.toLocaleLowerCase().includes(needle))
          .map((turn) => ({ chat: name.replace(/\.jsonl$/, ""), ...turn, texto: turn.texto.slice(0, 300) })),
      );
  },
  "memoria.listar": () => {
    const entry = (path, tipo) => ({ ruta: path, tipo, lineas: readFileSync(join(folder, path), "utf8").split("\n").length });
    const files = ["MEMORY.md", "SOUL.md"].filter((name) => existsSync(join(folder, name))).map((name) => entry(name, name === "SOUL.md" ? "solo lectura" : "memoria"));
    for (const [directory, tipo] of [["memory", "memoria"], ["referencias", "referencias"]]) {
      if (existsSync(join(folder, directory))) files.push(...readdirSync(join(folder, directory)).filter((name) => name.endsWith(".md")).map((name) => entry(`${directory}/${name}`, tipo)));
    }
    const skillsDirectory = join(folder, ".claude", "skills");
    if (existsSync(skillsDirectory)) {
      for (const name of readdirSync(skillsDirectory)) {
        if (existsSync(join(skillsDirectory, name, "SKILL.md"))) files.push(entry(`.claude/skills/${name}/SKILL.md`, SKILLS[name] ? "habilidad de Workspaces" : "habilidad tuya"));
      }
    }
    return files;
  },
  "memoria.leer": (path) => {
    const fullPath = checkedPath(folder, path, READABLE);
    return existsSync(fullPath) ? readFileSync(fullPath, "utf8") : null;
  },
  "memoria.escribir": (path, contents) => {
    if (typeof contents !== "string") throw new CodemodeError("El contenido tiene que ser texto");
    const fullPath = checkedPath(folder, path, WRITABLE);
    mkdirSync(dirname(fullPath), { recursive: true });
    writeFileSync(fullPath, contents);
    return { ok: true, ruta: path, bytes: Buffer.byteLength(contents) };
  },
  "referencias.buscar": async (text, options = {}) => {
    const { items = [] } = await askReferences("search_screens", { ...(text ? { query: String(text) } : {}), ...referenceArgs(options), limit: Math.min(60, Number(options.limite) || 12) });
    return items.map(asScreen);
  },
  "referencias.flujo": async (flujo, options = {}) => {
    const { flows = [] } = await askReferences("get_flow", { flow: String(flujo), ...referenceArgs(options), max_flows: Math.min(10, Number(options.maximo) || 3) });
    return flows.map((flow) => ({ nombre: flow.name, app: flow.app, plataforma: flow.platform, pasos: flow.steps, pantallas: flow.screens }));
  },
});

export const CODEMODE_TYPES = `// Escribe el cuerpo de una función async: usa await y termina con return <lo que quieres ver>.
// Filtra y resume dentro del programa: devuelve conteos, líneas puntuales o el texto final, no archivos ni chats
// enteros (el resultado se recorta a ${MAX_RESULT_CHARS} caracteres). console.log también se devuelve.
// No hay red, archivos ni procesos: solo esto.
type Turno = { rol: "dueño" | "bot" | "herramienta" | "error"; texto: string; fecha: string | null };
declare const chats: {
  /** Tus chats de los últimos días, el más nuevo primero. */
  listar(opciones?: { dias?: number }): Promise<{ id: string; fecha: string; titulo: string; turnos: number }[]>;
  /** Un chat por turnos. Por defecto solo lo que dijo tu dueño y lo que falló; pide roles: ["dueño","bot","herramienta","error"] para todo. "herramienta" es una línea por herramienta que usaste. */
  leer(id: string, opciones?: { roles?: Turno["rol"][] }): Promise<Turno[]>;
  /** Los turnos que contienen un texto (sin distinguir mayúsculas), en los chats de los últimos días. */
  buscar(texto: string, opciones?: { dias?: number; roles?: Turno["rol"][] }): Promise<(Turno & { chat: string })[]>;
};
declare const memoria: {
  /** Tus archivos con su tipo y cuántas líneas tienen. Las "habilidad de Workspaces" y "solo lectura" no se cambian. */
  listar(): Promise<{ ruta: string; tipo: "memoria" | "referencias" | "habilidad tuya" | "habilidad de Workspaces" | "solo lectura"; lineas: number }[]>;
  /** MEMORY.md, SOUL.md, memory/<tema>.md, referencias/<tema>.md o .claude/skills/<nombre>/SKILL.md; null si no existe. */
  leer(ruta: string): Promise<string | null>;
  /** Reemplaza el archivo entero: MEMORY.md, memory/<tema>.md, referencias/<tema>.md o una habilidad tuya. */
  escribir(ruta: string, contenido: string): Promise<{ ok: true; ruta: string; bytes: number }>;
};
type Filtros = { plataforma?: "ios" | "web" | "android"; categoria?: string; tipo?: string; flujo?: string; elemento?: string; app?: string };
type Pantalla = { id: number; app: string; plataforma: string; categoria: string; tipo: string; titulo: string; flujo: string | null; paso: number | null; elementos: string[]; imagen: string };
declare const referencias: {
  /** Pantallas reales de apps publicadas (biblioteca tipo Mobbin). texto busca en app, título, tipo, flujo, categoría y elementos. */
  buscar(texto: string | null, opciones?: Filtros & { limite?: number }): Promise<Pantalla[]>;
  /** Un recorrido paso a paso (Onboarding, Logging in, Checkout…), los más completos primero. */
  flujo(flujo: string, opciones?: { app?: string; plataforma?: string; maximo?: number }): Promise<{ nombre: string; app: string; plataforma: string; pasos: number; pantallas: unknown[] }[]>;
};`;

const clip = (text) => (text.length > MAX_RESULT_CHARS ? `${text.slice(0, MAX_RESULT_CHARS)}\n…(recortado: devuelve menos)` : text);

// One program in a fresh sandbox: each line it prints is an API call (answered here) or the end.
export const runProgram = (code, api) =>
  new Promise((resolve) => {
    const child = spawn("unshare", ["-rn", "env", "-i", process.execPath, "--permission", `--allow-fs-read=${SANDBOX_PATH}`, SANDBOX_PATH], { stdio: ["pipe", "pipe", "pipe"] });
    let calls = 0;
    let stderr = "";
    let buffer = "";
    const finish = (outcome) => {
      clearTimeout(timer);
      child.kill("SIGKILL");
      resolve({ ...outcome, llamadas: calls });
    };
    const timer = setTimeout(() => finish({ error: `Se pasó de ${RUN_TIMEOUT_MS / 1000} s` }), RUN_TIMEOUT_MS);
    const answer = (message) => child.stdin.write(`${JSON.stringify(message)}\n`);
    child.stdout.on("data", (chunk) => {
      buffer += chunk;
      let newline;
      while ((newline = buffer.indexOf("\n")) >= 0) {
        const message = JSON.parse(buffer.slice(0, newline));
        buffer = buffer.slice(newline + 1);
        if (message.type === "done") return finish(message);
        calls += 1;
        if (calls > MAX_CALLS) return finish({ error: `Más de ${MAX_CALLS} llamadas a la API` });
        const handler = api[message.name];
        Promise.resolve()
          .then(() => (handler ? handler(...(message.args ?? [])) : Promise.reject(new CodemodeError(`No existe ${message.name}`))))
          .then((result) => answer({ id: message.id, result: result ?? null }))
          .catch((error) => answer({ id: message.id, error: error.message }));
      }
    });
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.on("exit", () => finish({ error: stderr.trim().slice(-600) || "El programa terminó sin respuesta" }));
    answer({ type: "run", code, names: Object.keys(api) });
  });

export const codemodeServer = ({ folder, chatsDirectory }) => {
  const api = botApi({ folder, chatsDirectory });
  return createSdkMcpServer({
    name: "codemode",
    version: "0.1.0",
    tools: [
      tool(
        "ejecutar",
        `Corre un programa JavaScript que usa tu API y devuelve su resultado. Junta varios pasos en un programa (leer varios chats, filtrar, escribir) en vez de muchas llamadas: lo intermedio no pasa por tu contexto, solo lo que devuelves.\n\n${CODEMODE_TYPES}`,
        { codigo: z.string().describe("Cuerpo de una función async, con return al final.") },
        async ({ codigo }) => {
          const outcome = await runProgram(codigo, api);
          const parts = [];
          if (outcome.logs?.length) parts.push(`console:\n${outcome.logs.join("\n")}`);
          if (outcome.error) parts.push(`Error: ${outcome.error}`);
          else parts.push(typeof outcome.result === "string" ? outcome.result : JSON.stringify(outcome.result, null, 1));
          return { content: [{ type: "text", text: clip(parts.join("\n\n")) }], ...(outcome.error ? { isError: true } : {}) };
        },
      ),
    ],
  });
};

export { CodemodeError };
