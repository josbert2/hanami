// "Pasar a Codex": the session's thread condensed (your requests, Claude's last answers, the files it touched and the
// repo's state) and handed to Codex in a terminal at the project, so it picks up where Claude left off.
import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);
const PROMPTS_MAX = 15;
const PROMPT_CHARS = 600;
const REPLIES_MAX = 2;
const REPLY_CHARS = 2500;
const FILES_MAX = 40;
const STATUS_LINES = 40;
const HANDOFF_CHARS = 12_000;
const EDIT_TOOLS = new Set(["Write", "Edit", "MultiEdit", "NotebookEdit"]);

const clip = (text, max) => (text.length > max ? `${text.slice(0, max)}…` : text);

export const buildHandoff = async ({ workspace, title, items, target = "codex", instruction = "", summary = "", transcript = "" }) => {
  const prompts = items.filter((item) => item.kind === "text" && item.role === "user" && item.text?.trim()).map((item) => clip(item.text.trim(), PROMPT_CHARS));
  const replies = items.filter((item) => item.kind === "text" && item.role === "assistant" && item.text?.trim()).slice(-REPLIES_MAX).map((item) => clip(item.text.trim(), REPLY_CHARS));
  const files = [...new Set(items.filter((item) => item.kind === "tool" && EDIT_TOOLS.has(item.name)).map((item) => item.input?.file_path ?? item.input?.notebook_path).filter(Boolean))].slice(-FILES_MAX);
  let status = "";
  try {
    status = (await run("git", ["status", "--short", "--branch"], { cwd: workspace.path, timeout: 8000 })).stdout.split("\n").slice(0, STATUS_LINES).join("\n").trim();
  } catch {
    status = "(no es un repo de git)";
  }
  const sections = [
    target === "claude" ? "# Sigue desde una sesión anterior (Lens Workspaces)" : target === "bot" ? "# Te pasaron una sesión (Lens Workspaces)" : "# Traspaso desde Claude Code (Lens Workspaces)",
    `Proyecto: ${workspace.name} (${workspace.path}). Sesión: «${title || "sin título"}».`,
    target === "bot"
      ? `Tu dueño te pasó esta sesión para que te hagas cargo. El proyecto está en ${workspace.path}: trabaja ahí, no en tu carpeta. Primero revisa el estado actual del repo (lo de abajo puede estar a medio hacer) y no rehagas lo que ya está.`
      : target === "claude"
      ? "Esto viene de una sesión larga que cerré para gastar menos contexto. Sigue desde donde quedó: primero revisa el estado actual del repo (lo de abajo puede estar a medio hacer), no rehagas lo que ya está y no repitas este resumen. Dime en una o dos líneas en qué quedamos y qué sigue, y espera mi siguiente pedido."
      : "Venías trabajando esto con Claude. Sigue tú desde donde quedó: primero revisa el estado actual del repo (lo de abajo puede estar a medio hacer), no rehagas lo que ya está y pregúntame si algo no queda claro. Respóndeme en español neutro.",
    summary ? `## El traspaso que escribió la sesión anterior\n${clip(summary.trim(), HANDOFF_CHARS / 2)}` : "",
    transcript ? `## Historial completo\nLa conversación anterior está en ${transcript}. Si te falta un detalle, búscalo ahí con grep (por palabra clave); no lo leas entero.` : "",
    instruction ? `## Qué quiere que hagas con esto\n${clip(instruction.trim(), PROMPT_CHARS * 4)}` : "",
    `## Lo que pedí, en orden${prompts.length > PROMPTS_MAX ? ` (los últimos ${PROMPTS_MAX} de ${prompts.length})` : ""}\n${prompts.slice(-PROMPTS_MAX).map((prompt, index) => `${index + 1}. ${prompt}`).join("\n") || "(nada)"}`,
    replies.length ? `## Lo último que respondió Claude\n${replies.join("\n\n---\n\n")}` : "",
    files.length ? `## Archivos que tocó\n${files.map((file) => `- ${file}`).join("\n")}` : "",
    `## Estado de git\n${status || "(limpio)"}`,
  ].filter(Boolean);
  let text = sections.join("\n\n");
  if (text.length > HANDOFF_CHARS) text = `${text.slice(0, HANDOFF_CHARS)}\n\n(recortado)`;
  return text;
};

// A terminal at the project running Codex with the handoff as its first message.
export const openCodex = (cwd, prompt) =>
  new Promise((resolvePromise, reject) => {
    const child = spawn("gnome-terminal", ["--working-directory", cwd, "--", "codex", prompt], { cwd, detached: true, stdio: "ignore" });
    child.once("error", reject);
    child.once("spawn", () => {
      child.unref();
      resolvePromise();
    });
  });
