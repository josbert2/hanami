// Director → vault de Obsidian: lo que el Director sabe de un proyecto como notas enlazadas, para verlo en Obsidian
// (grafo, backlinks) y para que el propio Director navegue por enlaces. Por ahora en un vault aparte (~/director-vault)
// para probar, sin tocar el vault personal. Cada proyecto es una carpeta:
//   <proyecto>.md          nota índice (contexto, archivos, últimas corridas, lecciones)
//   bugs/                  una nota por lección (síntoma → causa → arreglo), enlazada a los archivos que nombra
//   features/              una nota por archivo tocado: sus corridas, lecciones y pendientes
//   runs/                  una nota por corrida: estado, qué pidió y qué archivos tocó
//   decisions/, glossary/  las escribe el agente al cerrar (decisiones de diseño, términos propios)
// Lo generado se reescribe en cada sincronización; decisions/ y glossary/ no se tocan.
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export const VAULT_DEFAULTS = { enabled: true, root: join(homedir(), "director-vault") };
const GENERATED_FOLDERS = ["bugs", "features", "runs"];
const AGENT_FOLDERS = ["decisions", "glossary"];
const MAX_RUNS_IN_INDEX = 10;
const FILE_PATTERN = /[\w@./-]+\.(?:tsx?|jsx?|mjs|cjs|css|scss|md|json|py|go|rs|sql|html|vue|svelte|php|rb|java|kt|swift|sh|yml|yaml)\b/g;
const ARROW_PATTERN = /\s*(?:→|->|=>)\s*/;
const HELD_ARROWS = ["→", "->", "=>"];
// An arrow inside parentheses is part of the symptom («(10 % sobre 2000 → -18000)»), not a separator.
const splitLesson = (text) =>
  text
    .replace(/\([^()]*\)/g, (group) => group.replace(/→|->|=>/g, (arrow) => String.fromCharCode(HELD_ARROWS.indexOf(arrow) + 1)))
    .split(ARROW_PATTERN)
    .map((part) => part.replace(/[\u0001-\u0003]/g, (held) => HELD_ARROWS[held.charCodeAt(0) - 1] ?? ""))
    .filter(Boolean);
const LABEL_PATTERN = /^\s*(?:[-*]\s*)?\**\s*(s[íi]ntoma|causa|arreglo|soluci[óo]n|fix)\s*\**\s*[:：]\s*(.+)$/i;
const syncs = new Map();
const TEMPLATE_PATTERN = /s[íi]ntoma\s*(?:→|->)\s*causa/i;

const writeAtomic = (filePath, text) => {
  const tmp = `${filePath}.${process.pid}.tmp`;
  writeFileSync(tmp, text);
  renameSync(tmp, filePath);
};

// A note name Obsidian links by: no slashes or characters wikilinks can't hold.
const noteName = (text) =>
  String(text)
    .replace(/[\\/#^|[\]:*?"<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80) || "sin-nombre";

const yaml = (fields) =>
  `---\n${Object.entries(fields)
    .filter(([, value]) => value !== null && value !== undefined && value !== "")
    .map(([key, value]) => `${key}: ${Array.isArray(value) ? `[${value.map((item) => JSON.stringify(item)).join(", ")}]` : JSON.stringify(value)}`)
    .join("\n")}\n---\n`;

const day = (milliseconds) => new Date(milliseconds).toISOString().slice(0, 10);

const parseLessons = (markdown) => {
  const lessons = [];
  let title = null;
  let labelled = {};
  const flush = () => {
    if (labelled.symptom || labelled.fix) lessons.push({ symptom: labelled.symptom ?? "", cause: labelled.cause ?? "", fix: labelled.fix ?? "", title, text: [labelled.symptom, labelled.cause, labelled.fix].filter(Boolean).join(" → ") });
    labelled = {};
  };
  for (const line of markdown.split("\n")) {
    const heading = /^#{1,6}\s+(.+)$/.exec(line);
    if (heading) {
      flush();
      title = heading[1].trim();
      continue;
    }
    const label = LABEL_PATTERN.exec(line);
    if (label) {
      const key = /^s/i.test(label[1]) ? "symptom" : /^c/i.test(label[1]) ? "cause" : "fix";
      if (labelled[key]) flush();
      labelled[key] = label[2].trim();
      continue;
    }
    const clean = line.replace(/^\s*(?:[-*+]|\d+\.)\s+/, "").replace(/\*\*/g, "").trim();
    const parts = splitLesson(clean);
    // «Formato: síntoma → causa → arreglo» explains the format; it isn't a lesson.
    if (parts.length >= 2 && !TEMPLATE_PATTERN.test(clean)) {
      flush();
      const [symptom, cause, ...rest] = parts;
      lessons.push({ symptom, cause: rest.length ? cause : "", fix: rest.length ? rest.join(" → ") : cause, title, text: clean });
    }
  }
  flush();
  return lessons;
};

const pendingOf = (markdown) => markdown.split("\n").flatMap((line) => (/^\s*[-*]\s+\[ \]\s+(.+)$/.exec(line)?.[1] ? [/^\s*[-*]\s+\[ \]\s+(.+)$/.exec(line)[1].trim()] : []));

const relativeTo = (path, root) => (root && path.startsWith(`${root}/`) ? path.slice(root.length + 1) : path);

// Clears what a previous sync generated, so renamed or vanished notes don't linger.
const clearGenerated = (folder) => {
  for (const name of readdirSafe(folder)) if (name.endsWith(".md")) unlinkSync(join(folder, name));
};

const readdirSafe = (folder) => {
  try {
    return readdirSync(folder);
  } catch {
    return [];
  }
};

export const vaultFolderOf = (vault, workspace) => join(vault.root, noteName(workspace.name));

export const vaultState = (vault, workspace) => {
  const folder = vaultFolderOf(vault, workspace);
  const count = (sub) => readdirSafe(join(folder, sub)).filter((name) => name.endsWith(".md")).length;
  return {
    ...vault,
    folder,
    exists: existsSync(folder),
    notes: Object.fromEntries([...GENERATED_FOLDERS, ...AGENT_FOLDERS].map((sub) => [sub, count(sub)])),
    lastSync: syncs.get(workspace.id) ?? null,
  };
};

// Writes the project's notes from the Director's files and history. Deterministic: no model involved.
export const syncDirectorVault = (vault, workspace, state) => {
  const folder = vaultFolderOf(vault, workspace);
  const project = noteName(workspace.name);
  mkdirSync(join(vault.root, ".obsidian"), { recursive: true });
  for (const sub of [...GENERATED_FOLDERS, ...AGENT_FOLDERS]) mkdirSync(join(folder, sub), { recursive: true });
  for (const sub of GENERATED_FOLDERS) clearGenerated(join(folder, sub));

  const lessons = parseLessons(state.files.aprendido.text).map((lesson) => ({ ...lesson, note: noteName(lesson.symptom || lesson.text), mentions: [...new Set((lesson.text.match(FILE_PATTERN) ?? []).map((path) => path.split("/").pop()))] }));
  const pending = pendingOf(state.files.progreso.text);

  // One note per touched file, named by the file; two files with the same name get their folder added.
  const files = new Map();
  // Only the repo's files: the Director's own files and this vault are touched by every run too.
  const isRepoFile = (path) => !workspace.path || path.startsWith(`${workspace.path}/`);
  for (const run of state.history) {
    for (const change of run.files.filter((file) => isRepoFile(file.path))) {
      const path = relativeTo(change.path, workspace.path);
      const entry = files.get(path) ?? { path, name: path.split("/").pop(), runs: [] };
      if (!entry.runs.includes(run)) entry.runs.push(run);
      files.set(path, entry);
    }
  }
  for (const lesson of lessons) for (const name of lesson.mentions) if (![...files.values()].some((file) => file.name === name)) files.set(name, { path: name, name, runs: [] });
  const nameCounts = new Map();
  for (const file of files.values()) nameCounts.set(file.name, (nameCounts.get(file.name) ?? 0) + 1);
  for (const file of files.values()) file.note = noteName(nameCounts.get(file.name) > 1 ? `${file.name} (${file.path.split("/").slice(-2, -1)[0] ?? ""})` : file.name);
  const fileNoteOf = (name) => [...files.values()].find((file) => file.name === name)?.note ?? noteName(name);

  const runNote = (run) => noteName(`${day(run.endedAt)} ${run.title || "corrida"}`);
  const usedRunNotes = new Map();
  for (const run of state.history) {
    let note = runNote(run);
    const seen = usedRunNotes.get(note) ?? 0;
    usedRunNotes.set(note, seen + 1);
    if (seen) note = noteName(`${note} ${seen + 1}`);
    run.note = note;
  }

  for (const lesson of lessons) {
    writeAtomic(
      join(folder, "bugs", `${lesson.note}.md`),
      `${yaml({ tipo: "bug", proyecto: project, archivos: lesson.mentions, origen: "director" })}# ${lesson.note}\n\n- **Síntoma:** ${lesson.symptom}\n${lesson.cause ? `- **Causa:** ${lesson.cause}\n` : ""}- **Arreglo:** ${lesson.fix}\n${lesson.title ? `\nAprendido en: ${lesson.title}\n` : ""}${lesson.mentions.length ? `\nArchivos: ${lesson.mentions.map((name) => `[[${fileNoteOf(name)}]]`).join(", ")}\n` : ""}\nProyecto: [[${project}]]\n`,
    );
  }

  for (const file of files.values()) {
    const fileLessons = lessons.filter((lesson) => lesson.mentions.includes(file.name));
    const filePending = pending.filter((task) => task.includes(file.name));
    const errors = file.runs.filter((run) => run.state === "error").length;
    writeAtomic(
      join(folder, "features", `${file.note}.md`),
      `${yaml({ tipo: "archivo", proyecto: project, ruta: file.path, toques: file.runs.length, errores: errors, origen: "director" })}# ${file.name}\n\n\`${file.path}\` · ${file.runs.length} ${file.runs.length === 1 ? "corrida" : "corridas"}${errors ? ` · ${errors} con error` : ""}\n\n## Lecciones\n${fileLessons.length ? fileLessons.map((lesson) => `- [[${lesson.note}]]`).join("\n") : "- Ninguna todavía."}\n\n## Pendiente\n${filePending.length ? filePending.map((task) => `- [ ] ${task}`).join("\n") : "- Nada."}\n\n## Corridas\n${file.runs.length ? file.runs.map((run) => `- [[${run.note}]] · ${run.state}`).join("\n") : "- Ninguna (solo aparece en una lección)."}\n\nProyecto: [[${project}]]\n`,
    );
  }

  for (const run of state.history) {
    const touched = [...new Set(run.files.filter((change) => isRepoFile(change.path)).map((change) => relativeTo(change.path, workspace.path)))];
    writeAtomic(
      join(folder, "runs", `${run.note}.md`),
      `${yaml({ tipo: "corrida", proyecto: project, estado: run.state, fecha: day(run.endedAt), sesion: run.sessionId, origen: "director" })}# ${run.title || "Corrida"}\n\n${day(run.endedAt)} · ${run.state === "finished" ? "terminó" : run.state === "error" ? "falló" : "se detuvo"}${run.errorText ? `\n\n> ${String(run.errorText).slice(0, 400)}` : ""}\n\n## Archivos\n${touched.length ? touched.map((path) => `- [[${files.get(path)?.note ?? noteName(path.split("/").pop())}]]`).join("\n") : "- Ninguno."}\n\nProyecto: [[${project}]]\n`,
    );
  }

  const ranked = [...files.values()].sort((first, second) => second.runs.length - first.runs.length);
  const decisions = readdirSafe(join(folder, "decisions")).filter((name) => name.endsWith(".md")).map((name) => name.slice(0, -3));
  const glossary = readdirSafe(join(folder, "glossary")).filter((name) => name.endsWith(".md")).map((name) => name.slice(0, -3));
  writeAtomic(
    join(folder, `${project}.md`),
    `${yaml({ tipo: "proyecto", ruta: workspace.path, origen: "director", sincronizado: new Date().toISOString() })}# ${project}\n\n${state.files.contexto.text.trim() ? `## Contexto\n${state.files.contexto.text.trim().replace(/^#\s.*\n?/, "")}\n\n` : ""}## Archivos más tocados\n${ranked.length ? ranked.slice(0, 20).map((file) => `- [[${file.note}]] · ${file.runs.length}`).join("\n") : "- Todavía ninguno."}\n\n## Lecciones\n${lessons.length ? lessons.map((lesson) => `- [[${lesson.note}]]`).join("\n") : "- Todavía ninguna."}\n\n## Decisiones\n${decisions.length ? decisions.map((name) => `- [[${name}]]`).join("\n") : "- Todavía ninguna."}\n\n## Glosario\n${glossary.length ? glossary.map((name) => `- [[${name}]]`).join("\n") : "- Todavía vacío."}\n\n## Últimas corridas\n${state.history.length ? state.history.slice(0, MAX_RUNS_IN_INDEX).map((run) => `- [[${run.note}]] · ${run.state}`).join("\n") : "- Todavía ninguna."}\n`,
  );
  const result = { at: Date.now(), notes: lessons.length + files.size + state.history.length + 1, error: null };
  syncs.set(workspace.id, result);
  return result;
};

const NOTE_FOLDERS = ["", ...GENERATED_FOLDERS, ...AGENT_FOLDERS];
const WIKILINK_PATTERN = /\[\[([^\]|#]+)(?:[#|][^\]]*)?\]\]/g;
const MAX_NOTE_CHARS = 20_000;

// Every note of the project's vault with its outgoing links, for the graph and the reader in the Director view.
export const readVaultNotes = (vault, workspace) => {
  const folder = vaultFolderOf(vault, workspace);
  return NOTE_FOLDERS.flatMap((sub) =>
    readdirSafe(join(folder, sub))
      .filter((name) => name.endsWith(".md"))
      .map((name) => {
        const path = join(folder, sub, name);
        const text = (() => {
          try {
            return readFileSync(path, "utf8").slice(0, MAX_NOTE_CHARS);
          } catch {
            return "";
          }
        })();
        const tipo = text.match(/^tipo:\s*"?([^"\n]+)"?/m)?.[1] ?? (sub || "proyecto");
        return { name: name.slice(0, -3), folder: sub || "index", tipo, text, links: [...new Set([...text.matchAll(WIKILINK_PATTERN)].map((match) => match[1].trim()))], updatedAt: statSync(path).mtimeMs };
      }),
  );
};

// What the agent writes itself at the end (decisions, terms), linked to the file notes.
export const vaultPromptLines = (vault, workspace) => {
  if (!vault.enabled) return [];
  const folder = vaultFolderOf(vault, workspace);
  return [
    `Vault de Obsidian del proyecto: ${folder}. Lecciones, archivos y corridas se generan solos; tú escribe solo si aparece algo de esto:`,
    `- una decisión de diseño o de arquitectura → ${join(folder, "decisions")}/<título corto>.md con frontmatter (tipo: decision, fecha) y secciones Contexto, Decisión y Por qué;`,
    `- un término propio del proyecto → ${join(folder, "glossary")}/<término>.md con una definición corta.`,
    "Enlaza con [[wikilinks]] a las notas de archivos (su nombre es el del archivo, por ejemplo [[server.mjs]]) y a [[" + noteName(workspace.name) + "]].",
    `Antes de tocar un archivo, lee su nota (${join(folder, "features")}/<archivo>.md) si existe, y las lecciones y decisiones que enlaza: ahí está lo que ya se aprendió de él.`,
  ];
};
