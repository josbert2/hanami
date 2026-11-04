/** Starts the block that tells Claude what you marked (and that the thread shows as a chip). */
export const CHECKLIST_NOTE_HEADER = "Avances que marqué en la lista:";

export type ChecklistStatus = "pending" | "running" | "done";

export interface ParsedChecklistItem {
  text: string;
  status: ChecklistStatus;
  depth: number;
  /** Plain bullets under a task already marked done, or "> nota" lines under any task: shown under it, without a box. */
  notes?: string[];
  /** "Archivos: `a.ts`, `b.ts`" under the task. */
  files?: string[];
}

export type DeclaredPhaseStatus = "pending" | "running" | "blocked" | "done";

/** What a plan's phase can say about itself, in "Clave: valor" lines between its heading and its tasks. */
export interface PhaseMeta {
  goal?: string;
  doneWhen?: string;
  status?: DeclaredPhaseStatus;
  blockedReason?: string;
  owner?: string;
  dates?: string;
}

export interface ParsedChecklistGroup {
  title: string | null;
  description: string | null;
  meta?: PhaseMeta;
  items: ParsedChecklistItem[];
}

/** Lines [start, end) of the answer that become one checklist: one group (a plain list) or several (phases). */
export interface ParsedChecklistBlock {
  start: number;
  end: number;
  /** "## Plan: nombre" right before the phases. */
  title?: string;
  groups: ParsedChecklistGroup[];
}

// "- [ ] x", "* [x] x", "1. [~] x". [~] and [/] mean "en curso" (Workspaces teaches Claude that convention).
const TASK_LINE = /^(\s*)(?:[-*+]|\d+[.)])\s+\[([ xX~/-])\]\s+(.*\S)\s*$/;
const LIST_LINE = /^(\s*)(?:[-*+]|\d+[.)])\s+(.*\S)\s*$/;
const HEADING = /^\s{0,3}#{1,4}\s+(.*?\S)\s*#*\s*$/;
const BOLD_HEADING = /^\s*\*\*([^*]+?)\*\*\s*:?\s*$/;
const RULE = /^\s*([-*_])(\s*\1){2,}\s*$/;
// A heading that names a phase: its plain list counts as a checklist even without boxes.
const PHASE_TITLE = /^(?:[^\p{L}\p{N}]*\d+[.)]?\s*)?(?:fase|etapa|phase|stage|hito|milestone|sprint)\b|^(?:paso|step|semana|week|d[ií]a|day|parte|part)\s+\d+/iu;
const LEADING_SYMBOLS = /^[^\p{L}\p{N}]+/u;
// Plain items (under a phase heading) that already say how they're going.
const DONE_MARK = /^(?:✅|✔️?|☑️?|\(listo\)|\[listo\])\s*/u;
const RUNNING_MARK = /^(?:⏳|🔄|🚧)\s*/u;

// "Objetivo: …", "**Listo cuando:** …", "Estado: bloqueada: falta la API key"…
const META_LINE = /^\s*(?:\*\*)?(objetivo|meta|listo cuando|terminada cuando|criterio(?: de listo)?|estado|responsable|asignad[oa]|due[ñn]o|fechas?|plazo)(?:\*\*)?\s*:\s*(?:\*\*)?\s*(.*\S)\s*$/iu;
const NOTE_LINE = /^\s*(?:>\s*|nota\s*:\s*)(.*\S)\s*$/iu;
const FILES_LINE = /^\s*(?:archivos?|files?)\s*:\s*(.*\S)\s*$/iu;
const PLAN_TITLE = /^(?:plan|hoja de ruta|roadmap)\b\s*[:—–-]?\s*(.*)$/iu;

const declaredStatus = (value: string): { status?: DeclaredPhaseStatus; blockedReason?: string } => {
  const text = value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  if (/^bloquead|^blocked/.test(text)) {
    const reason = value.replace(/^[^:—–-]*[:—–-]\s*/u, "");
    return { status: "blocked", ...(reason && reason !== value ? { blockedReason: reason } : {}) };
  }
  if (/^(?:lista|listo|hecha|hecho|terminad|completad|done)/.test(text)) return { status: "done" };
  if (/^(?:en curso|en progreso|haciendo|in progress|activa)/.test(text)) return { status: "running" };
  if (/^(?:pendiente|por hacer|sin empezar|todo)/.test(text)) return { status: "pending" };
  return {};
};

const addMeta = (meta: PhaseMeta, key: string, value: string) => {
  const name = key.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  if (name === "objetivo" || name === "meta") meta.goal = value;
  else if (name.startsWith("listo") || name.startsWith("terminada") || name.startsWith("criterio")) meta.doneWhen = value;
  else if (name === "estado") Object.assign(meta, declaredStatus(value));
  else if (name === "responsable" || name.startsWith("asignad") || name.startsWith("dueno") || name.startsWith("dueño")) meta.owner = value;
  else meta.dates = value;
};

const filesOf = (value: string) =>
  value
    .split(/[,;]\s*/)
    .map((file) => file.replace(/`/g, "").trim())
    .filter(Boolean);

const STATUS_OF_BOX: Record<string, ChecklistStatus> = { " ": "pending", x: "done", X: "done", "~": "running", "/": "running", "-": "running" };

const isBlank = (line: string | undefined) => !line?.trim();
const indentOf = (line: string) => (/^\s*/.exec(line)?.[0] ?? "").replace(/\t/g, "  ").length;

const cleanTitle = (title: string) => title.replace(/\*\*/g, "").replace(/:\s*$/, "").trim();
const headingOf = (line: string) => {
  const match = HEADING.exec(line) ?? BOLD_HEADING.exec(line);
  return match ? cleanTitle(match[1] ?? "") : null;
};
export const isPhaseTitle = (title: string) => PHASE_TITLE.test(title.replace(LEADING_SYMBOLS, (symbols) => (/\d/.test(symbols) ? symbols : "")));

// Lines inside ``` fences never become checklists.
const fencedLines = (lines: string[]) => {
  const fenced: boolean[] = [];
  let isOpen = false;
  for (const line of lines) {
    const isFence = line.startsWith("```");
    fenced.push(isOpen || isFence);
    if (isFence) isOpen = !isOpen;
  }
  return fenced;
};

const plainItem = (text: string, depth: number): ParsedChecklistItem => {
  const struck = /^~~(.+)~~$/.exec(text);
  if (struck) return { text: struck[1] ?? text, status: "done", depth };
  if (DONE_MARK.test(text)) return { text: text.replace(DONE_MARK, ""), status: "done", depth };
  if (RUNNING_MARK.test(text)) return { text: text.replace(RUNNING_MARK, ""), status: "running", depth };
  return { text, status: "pending", depth };
};

interface Scanner {
  lines: string[];
  fenced: boolean[];
}

const nextFilled = ({ lines, fenced }: Scanner, from: number) => {
  let index = from;
  while (index < lines.length && !fenced[index] && isBlank(lines[index])) index++;
  return index;
};

const startsItems = (line: string | undefined, allowPlain: boolean) => Boolean(line && (TASK_LINE.test(line) || (allowPlain && LIST_LINE.test(line))));

// One group from `from`: an optional heading (and one line of description), then its items.
const readGroup = (scanner: Scanner, from: number): { group: ParsedChecklistGroup; end: number } | null => {
  const { lines, fenced } = scanner;
  if (fenced[from]) return null;
  let title: string | null = null;
  let description: string | null = null;
  let index = from;
  const meta: PhaseMeta = {};
  const heading = headingOf(lines[from] ?? "");
  if (heading) {
    title = heading;
    index = nextFilled(scanner, from + 1);
    // Between the heading and the tasks: "Clave: valor" lines (a plan's phase) and at most one line of description.
    let cursor = index;
    let foundDescription: string | null = null;
    const foundMeta: PhaseMeta = {};
    while (cursor < lines.length && !fenced[cursor]) {
      const line = lines[cursor] ?? "";
      if (LIST_LINE.test(line) || headingOf(line)) break;
      const metaMatch = META_LINE.exec(line);
      if (metaMatch) addMeta(foundMeta, metaMatch[1] ?? "", metaMatch[2] ?? "");
      else if (foundDescription === null) foundDescription = line.trim();
      else break;
      cursor = nextFilled(scanner, cursor + 1);
    }
    if (cursor !== index && cursor < lines.length && !fenced[cursor] && startsItems(lines[cursor], isPhaseTitle(title) || Object.keys(foundMeta).length > 0)) {
      description = foundDescription;
      Object.assign(meta, foundMeta);
      index = cursor;
    }
  }
  if (index >= lines.length || fenced[index]) return null;
  const first = lines[index] ?? "";
  const mode = TASK_LINE.test(first) ? "task" : title && (isPhaseTitle(title) || Object.keys(meta).length) && LIST_LINE.test(first) ? "plain" : null;
  if (!mode) return null;
  const baseIndent = indentOf(first);
  const items: ParsedChecklistItem[] = [];
  let parentStatus: ChecklistStatus = "pending";
  let end = index;
  while (index < lines.length && !fenced[index]) {
    const line = lines[index] ?? "";
    const task = TASK_LINE.exec(line);
    const plain = task ? null : LIST_LINE.exec(line);
    const depth = indentOf(line) > baseIndent ? 1 : 0;
    if (task) {
      const status = STATUS_OF_BOX[task[2] ?? " "] ?? "pending";
      if (depth === 0) parentStatus = status;
      items.push({ text: task[3] ?? "", status, depth });
    } else if (plain && (mode === "plain" || depth > 0)) {
      // A plain bullet under a task is a sub-step: it joins the list, unchecked. Under a task already marked done it's
      // a note on how it went ("Probé…", "Necesita tu OK…"): neither a pending step nor a done one, so it isn't a box.
      const parent = items.findLast((item) => item.depth === 0);
      if (depth > 0 && parent && parentStatus === "done") (parent.notes ??= []).push(plain[2] ?? "");
      else items.push(plainItem(plain[2] ?? "", depth));
    } else if (indentOf(line) > baseIndent && items.length && (NOTE_LINE.test(line) || FILES_LINE.test(line))) {
      // Under a task: "> nota" / "Nota: …" and "Archivos: `a`, `b`".
      const last = items[items.length - 1];
      const files = FILES_LINE.exec(line);
      if (last && files) (last.files ??= []).push(...filesOf(files[1] ?? ""));
      else if (last) (last.notes ??= []).push(NOTE_LINE.exec(line)?.[1] ?? "");
    } else if (isBlank(line)) {
      const next = nextFilled(scanner, index);
      if (next < lines.length && !fenced[next] && startsItems(lines[next], mode === "plain") && !headingOf(lines[next] ?? "")) {
        index = next;
        continue;
      }
      break;
    } else {
      break;
    }
    index++;
    end = index;
  }
  return items.length ? { group: { title, description, ...(Object.keys(meta).length ? { meta } : {}), items }, end } : null;
};

// The checklists in an answer, as line ranges: a task list, or phases (a heading per phase with its items) that
// follow each other with only blank lines or rules between them.
export const scanChecklists = (source: string): ParsedChecklistBlock[] => {
  const lines = source.split("\n");
  const scanner: Scanner = { lines, fenced: fencedLines(lines) };
  const blocks: ParsedChecklistBlock[] = [];
  let index = 0;
  while (index < lines.length) {
    const found = readGroup(scanner, index);
    if (!found) {
      index++;
      continue;
    }
    const block: ParsedChecklistBlock = { start: index, end: found.end, groups: [found.group] };
    // "## Plan: nombre" just above the first phase names the plan.
    let above = index - 1;
    while (above >= 0 && isBlank(lines[above])) above--;
    const planHeading = above >= 0 && !scanner.fenced[above] ? headingOf(lines[above] ?? "") : null;
    const planTitle = planHeading ? PLAN_TITLE.exec(planHeading) : null;
    if (planTitle) {
      block.title = planTitle[1]?.trim() || planHeading || undefined;
      block.start = above;
    }
    while (found.group.title) {
      let next = block.end;
      while (next < lines.length && !scanner.fenced[next] && (isBlank(lines[next]) || RULE.test(lines[next] ?? ""))) next++;
      const following = next < lines.length ? readGroup(scanner, next) : null;
      if (!following?.group.title) break;
      block.groups.push(following.group);
      block.end = following.end;
    }
    blocks.push(block);
    index = block.end;
  }
  return blocks;
};

// For matching the same item across answers: no accents, marks, case or trailing punctuation.
export const normalizeItemText = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[`*_~]/g, "")
    .replace(/\s+/g, " ")
    .replace(/[\s.:;,!?]+$/, "")
    .trim();

const MIN_PREFIX_MATCH = 12;
export const isSameItem = (left: string, right: string) =>
  left === right || (Math.min(left.length, right.length) >= MIN_PREFIX_MATCH && (left.startsWith(right) || right.startsWith(left)));
