import type { ToolItem } from "../thread-types";
import { countLines } from "./count-lines";
import { kbTool } from "./kb-tool";

const TOOL_VERBS: Record<string, string> = {
  Bash: "Ejecutar",
  Read: "Leer",
  Write: "Escribir",
  Edit: "Editar",
  MultiEdit: "Editar",
  NotebookEdit: "Editar",
  Grep: "Buscar",
  Glob: "Buscar archivos",
  WebFetch: "Abrir",
  WebSearch: "Buscar en la web",
  Task: "Delegar",
  Agent: "Delegar",
  Skill: "Skill",
  TodoWrite: "Tareas",
};
export const ACTIVE_VERBS: Record<string, string> = {
  Bash: "Ejecutando",
  Read: "Leyendo",
  Write: "Escribiendo",
  Edit: "Editando",
  MultiEdit: "Editando",
  Grep: "Buscando",
  Glob: "Buscando archivos",
  WebFetch: "Abriendo",
  WebSearch: "Buscando en la web",
  Task: "Delegando",
  Agent: "Delegando",
};
// What the pending row says while Claude writes a long input, instead of a bare verb.
const WRITING_LABELS: Record<string, string> = {
  Bash: "Escribiendo el comando…",
  Write: "Escribiendo el archivo…",
  Edit: "Escribiendo la edición…",
  MultiEdit: "Escribiendo la edición…",
};
const THOUSAND = 1000;
const writingCountFormat = new Intl.NumberFormat("es", { maximumFractionDigits: 1, minimumFractionDigits: 1 });

// "850 caracteres", "1,2 k caracteres".
export const writingCount = (chars: number) => (chars < THOUSAND ? `${chars} caracteres` : `${writingCountFormat.format(chars / THOUSAND)} k caracteres`);

const PEDIDO_STATES: Record<string, string> = { trabajando: "en curso", revisar: "para revisar", listo: "listo", pendiente: "pendiente" };
const FILE_TOOLS = ["Read", "Write", "Edit", "MultiEdit", "NotebookEdit"];
export const MONO_TOOLS = new Set(["Bash", "Read", "Write", "Edit", "MultiEdit", "NotebookEdit", "Glob", "Grep"]);

const toolVerb = (name: string) => TOOL_VERBS[name] ?? name.replace(/^mcp__/, "").replaceAll("__", " · ");

export const shortSummary = (tool: ToolItem) => {
  // For commands show what actually runs, not Claude's description of it.
  if (tool.name === "Bash" && tool.input?.command) return String(tool.input.command).split("\n")[0] ?? "";
  const summary = tool.summary ?? "";
  return FILE_TOOLS.includes(tool.name) ? summary.split("/").slice(-2).join("/") : summary;
};

export const chipLabel = (tool: ToolItem) => {
  const input = tool.input ?? {};
  // Lo que toca la base de conocimiento se lee como tal, no como el comando o el archivo que abrió.
  const kb = kbTool(tool);
  if (kb) return tool.status === "running" ? kb.doing : kb.done;
  // Still being written: just the verb, until its input lands ("Escribir 0 líneas" would be wrong).
  if (tool.pending) return WRITING_LABELS[tool.name] ?? toolVerb(tool.name);
  if (tool.name === "Bash" && input.description) return input.description;
  if (tool.name === "Write") return `Escribir ${countLines(input.content)} líneas`;
  if (tool.name === "mcp__pedidos__anotar_pedido") return "Gestor de pedidos · anotó";
  if (tool.name === "mcp__pedidos__actualizar_pedido") return `Gestor de pedidos · ${PEDIDO_STATES[String(input.state)] ?? "actualizó"}`;
  if (tool.name === "mcp__pedidos__ver_pedidos") return "Gestor de pedidos · revisó la lista";
  return toolVerb(tool.name);
};

export const chipText = (tool: ToolItem) => {
  // The pending row shows its preview growing below, not in the chip.
  if (tool.pending) return "";
  const kb = kbTool(tool);
  if (kb) return kb.detail;
  if (tool.name === "Bash") return String(tool.input?.command ?? "").split("\n")[0] ?? "";
  if (tool.name.startsWith("mcp__pedidos__")) return tool.input?.title ?? tool.input?.note ?? (tool.input?.id ? `#${String(tool.input.id).replace(/^#/, "")}` : "");
  return shortSummary(tool);
};

export type ChipIconKind = "think" | "write" | "run" | "read" | "search" | "book";

export const iconKind = (toolName: string): ChipIconKind => {
  if (["Write", "Edit", "MultiEdit", "NotebookEdit"].includes(toolName)) return "write";
  if (toolName === "Bash") return "run";
  if (toolName === "Read") return "read";
  if (["Grep", "Glob", "WebSearch", "WebFetch"].includes(toolName)) return "search";
  return "think";
};

// El ícono de una llamada concreta: un libro si consulta o guarda en la base de conocimiento.
export const toolIconKind = (tool: ToolItem): ChipIconKind => (kbTool(tool) ? "book" : iconKind(tool.name));
