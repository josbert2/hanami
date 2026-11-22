import type { ThreadItem, ToolItem } from "./thread-types";
import { diffStat } from "./utils/diff-stat";
import { ACTIVE_VERBS, chipLabel, chipText, iconKind, type ChipIconKind } from "./utils/tool-labels";
import { isPlumbing } from "./utils/tool-status";

// Los pasos que el bot fue dando en su chat, para la tarjeta de run (mockup tarjeta-run-bot).
export interface RunStep {
  id: string;
  icon: ChipIconKind;
  /** Lo que está haciendo («Editando invoice.ts») y lo que hizo («Editó invoice.ts»). */
  doing: string;
  done: string;
  /** El comando o archivo exacto, para pedir permiso con lo que de verdad va a correr. */
  detail: string;
  start: number | null;
  isRunning: boolean;
}

export interface ChangedFile {
  path: string;
  add: number;
  del: number;
}

const PAST_VERBS: Record<string, string> = {
  Bash: "Ejecutó",
  Read: "Leyó",
  Write: "Escribió",
  Edit: "Editó",
  MultiEdit: "Editó",
  NotebookEdit: "Editó",
  Grep: "Buscó",
  Glob: "Buscó archivos",
  WebFetch: "Abrió",
  WebSearch: "Buscó en la web",
  Task: "Delegó",
  Agent: "Delegó",
};
// Lecturas y búsquedas seguidas se juntan en un paso: «Leyó 12 archivos».
const GROUPED = new Set(["Read", "Grep", "Glob"]);
const GROUP_NOUN: Record<string, [string, string]> = { Read: ["Leyendo", "Leyó"], Grep: ["Buscando en", "Buscó en"], Glob: ["Buscando", "Buscó"] };
const WRITE_TOOLS = new Set(["Write", "Edit", "MultiEdit", "NotebookEdit"]);

const join = (verb: string, target: string) => (target ? `${verb} ${target}` : verb);

const labels = (tool: ToolItem) => {
  if (tool.name === "Bash" && tool.input?.description) return { doing: String(tool.input.description), done: String(tool.input.description) };
  const target = chipText(tool);
  const active = ACTIVE_VERBS[tool.name];
  const past = PAST_VERBS[tool.name];
  if (!active || !past) return { doing: join(chipLabel(tool), target), done: join(chipLabel(tool), target) };
  return { doing: join(active, target), done: join(past, target) };
};

const toolsOf = (items: ThreadItem[], since: number) =>
  items.filter((item): item is ToolItem => item.kind === "tool" && !item.parent && !isPlumbing(item) && (item.at === undefined || item.at >= since));

export const runSteps = (items: ThreadItem[], since: number, seenAt: Map<string, number>): RunStep[] => {
  const steps: RunStep[] = [];
  let group: { name: string; count: number } | null = null;
  for (const tool of toolsOf(items, since)) {
    const start = tool.at ?? seenAt.get(tool.id) ?? null;
    const isRunning = tool.status === "running";
    const last = steps.at(-1);
    if (group && last && group.name === tool.name && GROUPED.has(tool.name)) {
      group.count += 1;
      const [doing, done] = GROUP_NOUN[tool.name] ?? ["", ""];
      const noun = `${group.count} archivos`;
      steps[steps.length - 1] = { ...last, doing: `${doing} ${noun}`, done: `${done} ${noun}`, isRunning };
      continue;
    }
    group = { name: tool.name, count: 1 };
    steps.push({ id: tool.id, icon: iconKind(tool.name), ...labels(tool), detail: chipText(tool), start, isRunning });
  }
  return steps;
};

export const changedFiles = (items: ThreadItem[], since: number): ChangedFile[] => {
  const byPath = new Map<string, ChangedFile>();
  for (const tool of toolsOf(items, since)) {
    if (!WRITE_TOOLS.has(tool.name) || tool.status === "error") continue;
    const path = String(tool.input?.file_path ?? tool.summary ?? "").split("/").at(-1) ?? "";
    if (!path) continue;
    const stat = diffStat(tool) ?? { add: 0, del: 0 };
    const current = byPath.get(path) ?? { path, add: 0, del: 0 };
    byPath.set(path, { path, add: current.add + stat.add, del: current.del + stat.del });
  }
  return [...byPath.values()];
};
