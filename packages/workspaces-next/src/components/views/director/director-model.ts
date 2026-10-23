import type { DirectorHistoryEntry, DirectorState } from "@/components/settings/director/director-queries";

export interface DirectorLesson {
  id: string;
  symptom: string;
  cause: string;
  fix: string;
  /** The heading it sits under (often a date and what was being done). */
  title: string | null;
  date: string | null;
  text: string;
}

export interface DirectorTask {
  text: string;
  isDone: boolean;
}

export type HeatMetric = "touches" | "lessons" | "errors";

export interface DirectorFileStat {
  path: string;
  name: string;
  folder: string;
  touches: number;
  runs: DirectorHistoryEntry[];
  errors: number;
  lessons: DirectorLesson[];
  pending: DirectorTask[];
}

const FILE_PATTERN = /[\w@./-]+\.(?:tsx?|jsx?|mjs|cjs|css|scss|md|json|py|go|rs|sql|html|vue|svelte|php|rb|java|kt|swift|sh|yml|yaml)\b/g;
const ARROW_PATTERN = /\s*(?:→|->|=>)\s*/;
const HELD_ARROWS = ["→", "->", "=>"];
// An arrow inside parentheses is part of the symptom («(10 % sobre 2000 → -18000)»), not a separator.
const splitLesson = (text: string) =>
  text
    .replace(/\([^()]*\)/g, (group) => group.replace(/→|->|=>/g, (arrow) => String.fromCharCode(HELD_ARROWS.indexOf(arrow) + 1)))
    .split(ARROW_PATTERN)
    .map((part) => part.replace(/[\u0001-\u0003]/g, (held) => HELD_ARROWS[held.charCodeAt(0) - 1] ?? ""))
    .filter(Boolean);
// «Formato: síntoma → causa → arreglo» explains the format; it isn't a lesson.
const TEMPLATE_PATTERN = /s[íi]ntoma\s*(?:→|->)\s*causa/i;
const DATE_PATTERN = /\b(\d{4}-\d{2}-\d{2}|\d{1,2} (?:ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)[a-z]*)\b/i;
const LABEL_PATTERN = /^\s*(?:[-*]\s*)?\**\s*(s[íi]ntoma|causa|arreglo|soluci[óo]n|fix)\s*\**\s*[:：]\s*(.+)$/i;

const stripBullet = (line: string) => line.replace(/^\s*(?:[-*+]|\d+\.)\s+/, "").replace(/\*\*/g, "").trim();

// APRENDIDO.md: lessons written as «síntoma → causa → arreglo» on one line, or as labelled lines (Síntoma: …,
// Causa: …, Arreglo: …). The heading above gives them a title and, often, a date.
export const parseLessons = (markdown: string): DirectorLesson[] => {
  const lessons: DirectorLesson[] = [];
  let title: string | null = null;
  let labelled: Partial<Record<"symptom" | "cause" | "fix", string>> = {};
  const flushLabelled = () => {
    if (labelled.symptom || labelled.fix) {
      const text = [labelled.symptom, labelled.cause, labelled.fix].filter(Boolean).join(" → ");
      lessons.push({ id: `${lessons.length}`, symptom: labelled.symptom ?? "", cause: labelled.cause ?? "", fix: labelled.fix ?? "", title, date: title?.match(DATE_PATTERN)?.[1] ?? null, text });
    }
    labelled = {};
  };
  for (const line of markdown.split("\n")) {
    const heading = /^#{1,6}\s+(.+)$/.exec(line);
    if (heading) {
      flushLabelled();
      title = heading[1]?.trim() ?? null;
      continue;
    }
    const label = LABEL_PATTERN.exec(line);
    if (label) {
      const key = /^s/i.test(label[1] ?? "") ? "symptom" : /^c/i.test(label[1] ?? "") ? "cause" : "fix";
      if (labelled[key]) flushLabelled();
      labelled[key] = label[2]?.trim();
      continue;
    }
    const clean = stripBullet(line);
    const parts = splitLesson(clean);
    if (parts.length >= 2 && !TEMPLATE_PATTERN.test(clean)) {
      flushLabelled();
      const [symptom = "", cause = "", ...rest] = parts;
      const fix = rest.length ? rest.join(" → ") : cause;
      lessons.push({ id: `${lessons.length}`, symptom, cause: rest.length ? cause : "", fix, title, date: (clean.match(DATE_PATTERN) ?? title?.match(DATE_PATTERN))?.[1] ?? null, text: clean });
    }
  }
  flushLabelled();
  return lessons;
};

// PROGRESO.md: its checkboxes («- [ ]» pending, «- [x]» done).
export const parseTasks = (markdown: string): DirectorTask[] =>
  markdown.split("\n").flatMap((line) => {
    const match = /^\s*[-*]\s+\[( |x|X)\]\s+(.+)$/.exec(line);
    return match ? [{ text: (match[2] ?? "").trim(), isDone: match[1] !== " " }] : [];
  });

// CONTEXTO.md: the stack line, if it says it.
export const stackOf = (markdown: string) => {
  const lines = markdown.split("\n");
  const inline = lines.find((line) => /\bstack\b\s*[:：]/i.test(line));
  if (inline) return stripBullet(inline.split(/[:：]/).slice(1).join(":"));
  const heading = lines.findIndex((line) => /^#{1,6}\s+.*stack/i.test(line));
  const next = heading >= 0 ? lines.slice(heading + 1).find((line) => line.trim() && !line.startsWith("#")) : undefined;
  return next ? stripBullet(next) : null;
};

const relativeTo = (path: string, root: string | null) => (root && path.startsWith(`${root}/`) ? path.slice(root.length + 1) : path);
const mentions = (text: string, name: string) => text.includes(name);

// One entry per file the Director touched: how often, in which runs, how many failed, and the lessons and pending
// tasks that mention it by name.
export const fileStatsOf = (state: DirectorState, projectPath: string | null): DirectorFileStat[] => {
  const lessons = parseLessons(state.files.aprendido.text);
  const pending = parseTasks(state.files.progreso.text).filter((task) => !task.isDone);
  const byPath = new Map<string, DirectorFileStat>();
  for (const run of state.history) {
    // Only the repo's files: the Director's own files and its vault are written by every run too.
    for (const file of run.files.filter((change) => !projectPath || change.path.startsWith(`${projectPath}/`))) {
      const path = relativeTo(file.path, projectPath);
      const name = path.split("/").pop() ?? path;
      const stat = byPath.get(path) ?? { path, name, folder: path.split("/").slice(-3, -1).join("/"), touches: 0, runs: [], errors: 0, lessons: [], pending: [] };
      if (!stat.runs.includes(run)) {
        stat.runs.push(run);
        stat.touches++;
        if (run.state === "error") stat.errors++;
      }
      byPath.set(path, stat);
    }
  }
  // Files only named in a lesson count too (with no touches): the map shows where problems were learned.
  for (const lesson of lessons) {
    for (const mention of lesson.text.match(FILE_PATTERN) ?? []) {
      const name = mention.split("/").pop() ?? mention;
      if (![...byPath.values()].some((stat) => stat.name === name)) byPath.set(mention, { path: mention, name, folder: mention.split("/").slice(-3, -1).join("/"), touches: 0, runs: [], errors: 0, lessons: [], pending: [] });
    }
  }
  for (const stat of byPath.values()) {
    stat.lessons = lessons.filter((lesson) => mentions(lesson.text, stat.name) || Boolean(lesson.title && mentions(lesson.title, stat.name)));
    stat.pending = pending.filter((task) => mentions(task.text, stat.name));
  }
  return [...byPath.values()];
};

export const metricOf = (stat: DirectorFileStat, metric: HeatMetric) => (metric === "touches" ? stat.touches : metric === "lessons" ? stat.lessons.length : stat.errors);

export interface TreemapCell<Item> {
  item: Item;
  left: number;
  top: number;
  width: number;
  height: number;
}

// Squarified treemap (Bruls et al.): rows of cells laid along the shorter side, keeping them close to square.
// Positions are percentages of the box.
export const squarify = <Item>(items: readonly { item: Item; value: number }[], width = 100, height = 100): TreemapCell<Item>[] => {
  const total = items.reduce((sum, entry) => sum + entry.value, 0);
  if (!total) return [];
  const scale = (width * height) / total;
  const queue = items.filter((entry) => entry.value > 0).map((entry) => ({ item: entry.item, area: entry.value * scale })).sort((first, second) => second.area - first.area);
  const cells: TreemapCell<Item>[] = [];
  let box = { left: 0, top: 0, width, height };
  const worst = (row: { area: number }[], side: number) => {
    const sum = row.reduce((acc, entry) => acc + entry.area, 0);
    const largest = Math.max(...row.map((entry) => entry.area));
    const smallest = Math.min(...row.map((entry) => entry.area));
    return Math.max((side * side * largest) / (sum * sum), (sum * sum) / (side * side * smallest));
  };
  let row: { item: Item; area: number }[] = [];
  const layoutRow = () => {
    const sum = row.reduce((acc, entry) => acc + entry.area, 0);
    const isWide = box.width >= box.height;
    const thickness = isWide ? sum / box.height : sum / box.width;
    let offset = 0;
    for (const entry of row) {
      const length = entry.area / thickness;
      cells.push(isWide ? { item: entry.item, left: box.left, top: box.top + offset, width: thickness, height: length } : { item: entry.item, left: box.left + offset, top: box.top, width: length, height: thickness });
      offset += length;
    }
    box = isWide ? { left: box.left + thickness, top: box.top, width: box.width - thickness, height: box.height } : { left: box.left, top: box.top + thickness, width: box.width, height: box.height - thickness };
    row = [];
  };
  for (const entry of queue) {
    const side = Math.min(box.width, box.height);
    if (!row.length || worst([...row, entry], side) <= worst(row, side)) row.push(entry);
    else {
      layoutRow();
      row.push(entry);
    }
  }
  if (row.length) layoutRow();
  return cells;
};
