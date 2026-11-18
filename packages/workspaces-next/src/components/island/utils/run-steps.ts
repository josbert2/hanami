import type { ThreadItem, ToolItem } from "@/components/thread/thread-types";
import { isPlumbing, TASK_TOOLS } from "@/components/thread/utils/tool-status";

// What a finished tool did, in past tense; tools in a row with the same verb add up ("Leyó 4 archivos").
const PAST: Record<string, [string, string, string]> = {
  Read: ["Leyó", "archivo", "archivos"],
  Edit: ["Editó", "archivo", "archivos"],
  MultiEdit: ["Editó", "archivo", "archivos"],
  NotebookEdit: ["Editó", "archivo", "archivos"],
  Write: ["Escribió", "archivo", "archivos"],
  Grep: ["Buscó en el código", "vez", "veces"],
  Glob: ["Buscó archivos", "vez", "veces"],
  WebFetch: ["Abrió", "página", "páginas"],
  WebSearch: ["Buscó en la web", "vez", "veces"],
  Task: ["Delegó a", "subagente", "subagentes"],
  Agent: ["Delegó a", "subagente", "subagentes"],
};
const SAME_VERB: Record<string, string> = { MultiEdit: "Edit", NotebookEdit: "Edit" };
const COUNTLESS = new Set(["Grep", "Glob", "WebSearch"]);

const commandOf = (tool: ToolItem) => String(tool.input?.command ?? "").split("\n")[0]?.trim() ?? "";
// The program a command runs ("npx tsc --noEmit" → "tsc"), for "Corrió tsc".
const programOf = (command: string) => {
  const words = command.replace(/^(?:cd \S+ && |sudo )/, "").split(/\s+/).filter((word) => !/^-|=/.test(word));
  const first = words[0] ?? "";
  return ["npx", "pnpm", "npm", "node", "bunx", "yarn"].includes(first) ? words.slice(0, 2).join(" ").replace(/^(?:npx|bunx) /, "") : first;
};

const labelOf = (name: string, tools: ToolItem[]) => {
  if (name === "Bash") {
    if (tools.length > 1) return `Ejecutó ${tools.length} comandos`;
    const program = programOf(commandOf(tools[0] as ToolItem));
    return program ? `Corrió ${program}` : "Ejecutó un comando";
  }
  const past = PAST[name];
  if (!past) return `Usó ${name.replace(/^mcp__/, "").replaceAll("__", " · ")}`;
  const [verb, one, many] = past;
  if (COUNTLESS.has(name)) return tools.length > 1 ? `${verb} ${tools.length} ${many}` : verb;
  return `${verb} ${tools.length} ${tools.length === 1 ? one : many}`;
};

// The run's last finished steps, oldest first: its own tools (after its prompt), grouped by verb.
export const runSteps = (items: ThreadItem[], runId: string, limit: number) => {
  const promptIndex = items.findIndex((item) => item.id === `${runId}-prompt`);
  const start = promptIndex >= 0 ? promptIndex + 1 : items.findLastIndex((item) => item.kind === "text" && item.role === "user") + 1;
  const tools = items.slice(start).filter((item): item is ToolItem => item.kind === "tool" && item.status !== "running" && !item.pending && !isPlumbing(item) && !TASK_TOOLS.has(item.name) && item.name !== "ToolSearch");
  const groups: { name: string; tools: ToolItem[] }[] = [];
  for (const tool of tools) {
    const name = SAME_VERB[tool.name] ?? tool.name;
    const last = groups.at(-1);
    if (last && last.name === name) last.tools.push(tool);
    else groups.push({ name, tools: [tool] });
  }
  return groups.slice(-limit).map((group) => labelOf(group.name, group.tools));
};
