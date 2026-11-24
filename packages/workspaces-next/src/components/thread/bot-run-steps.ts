import type { ThreadItem, ToolItem } from "./thread-types";
import { diffStat } from "./utils/diff-stat";
import { kbTool } from "./utils/kb-tool";
import { ACTIVE_VERBS, chipLabel, chipText, type ChipIconKind, toolIconKind } from "./utils/tool-labels";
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
  const kb = kbTool(tool);
  if (kb) return { doing: join(kb.doing, kb.detail), done: join(kb.done, kb.detail) };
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
    // Las consultas a la base de conocimiento van cada una en su paso, con su título.
    const isKb = Boolean(kbTool(tool));
    if (group && last && !isKb && group.name === tool.name && GROUPED.has(tool.name)) {
      group.count += 1;
      const [doing, done] = GROUP_NOUN[tool.name] ?? ["", ""];
      const noun = `${group.count} archivos`;
      steps[steps.length - 1] = { ...last, doing: `${doing} ${noun}`, done: `${done} ${noun}`, isRunning };
      continue;
    }
    group = isKb ? null : { name: tool.name, count: 1 };
    steps.push({ id: tool.id, icon: toolIconKind(tool), ...labels(tool), detail: chipText(tool), start, isRunning });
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

// Estados con prueba (idea de omher): «Listo» solo pasa a «Verificado» si después del último cambio corrió algo que
// lo comprueba —tests, tipos, build, una captura o un revisor— y no falló.
export interface RunProof {
  /** «con tipos y captura», «falló: tests»… */
  label: string;
  isOk: boolean;
}

const PROOF_COMMANDS: [RegExp, string][] = [
  [/\b(vitest|jest|pytest|mocha|playwright test|cargo test|go test)\b|\b(npm|pnpm|yarn|bun)\s+(run\s+)?test\b/, "tests"],
  [/\btsc\b|\btypecheck\b|\bmypy\b|\bcargo check\b/, "tipos"],
  [/\b(vite|vp|next|tsup)\s+build\b|\b(npm|pnpm|yarn|bun)\s+(run\s+)?build\b|\bcargo build\b/, "build"],
  [/\b(eslint|oxlint|biome|ruff)\b|\b(npm|pnpm|yarn|bun)\s+(run\s+)?lint\b/, "lint"],
  [/recordVideo|ffmpeg\b.*\.webm|\.webm\b.*ffmpeg/i, "video"],
  [/playwright|screenshot|captura/i, "captura"],
];
const REVIEW_AGENTS = /revisor|tester|review|qa/i;

const proofOf = (tool: ToolItem): string | null => {
  if (tool.name === "Bash") {
    const text = `${String(tool.input?.command ?? "")} ${String(tool.input?.description ?? "")}`;
    return PROOF_COMMANDS.find(([pattern]) => pattern.test(text))?.[1] ?? null;
  }
  if (tool.name === "Read" && /\.(png|jpe?g|webp)$/i.test(String(tool.input?.file_path ?? ""))) return "captura";
  if ((tool.name === "Agent" || tool.name === "Task") && REVIEW_AGENTS.test(String(tool.input?.subagent_type ?? ""))) return "revisión";
  return null;
};

export const runProof = (items: ThreadItem[], since: number): RunProof | null => {
  const tools = toolsOf(items, since);
  const lastWrite = tools.findLastIndex((tool) => WRITE_TOOLS.has(tool.name));
  const checks = tools.slice(lastWrite + 1).flatMap((tool) => {
    const what = proofOf(tool);
    return what && tool.status !== "running" ? [{ what, isOk: tool.status !== "error" }] : [];
  });
  if (!checks.length) return null;
  const failed = checks.find((check) => !check.isOk);
  if (failed) return { label: `falló: ${failed.what}`, isOk: false };
  const names = [...new Set(checks.map((check) => check.what))];
  return { label: `con ${names.length > 1 ? `${names.slice(0, -1).join(", ")} y ${names.at(-1)}` : names[0]}`, isOk: true };
};
