/** Starts the block that tells Claude what you marked (and that the thread shows as a chip). */
export const CHECKLIST_NOTE_HEADER = "Avances que marqué en la lista:";

export type ChecklistStatus = "pending" | "running" | "done";

export interface ParsedChecklistItem {
  text: string;
  status: ChecklistStatus;
  depth: number;
  /** Plain bullets under a task already marked done: how it went, shown under it without a box or a count. */
  notes?: string[];
}

export interface ParsedChecklistGroup {
  title: string | null;
  description: string | null;
  items: ParsedChecklistItem[];
}

/** Lines [start, end) of the answer that become one checklist: one group (a plain list) or several (phases). */
export interface ParsedChecklistBlock {
  start: number;
  end: number;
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
  const heading = headingOf(lines[from] ?? "");
  if (heading) {
    title = heading;
    index = nextFilled(scanner, from + 1);
    const line = lines[index] ?? "";
    if (index < lines.length && !fenced[index] && !LIST_LINE.test(line) && !headingOf(line)) {
      const after = nextFilled(scanner, index + 1);
      if (!fenced[after] && startsItems(lines[after], isPhaseTitle(title))) {
        description = line.trim();
        index = after;
      }
    }
  }
  if (index >= lines.length || fenced[index]) return null;
  const first = lines[index] ?? "";
  const mode = TASK_LINE.test(first) ? "task" : title && isPhaseTitle(title) && LIST_LINE.test(first) ? "plain" : null;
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
  return items.length ? { group: { title, description, items }, end } : null;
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
