// Director: el modo de trabajo con ciclo completo (ubicar, reproducir, arreglar, verificar, documentar) para
// cualquier proyecto. Cada workspace tiene su carpeta de contexto, por su id, en
// ~/.config/react-scan-lens/director/<id>/: CONTEXTO, PROGRESO, APRENDIDO, la configuración y el historial de
// corridas. Si el repo ya trae sus propias reglas (CLAUDE.md, docs/INDEX.md), el director las usa también.
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { ECC_DEFAULTS, eccAgents, eccPromptLines, eccSkills, eccState } from "./director-ecc.mjs";
import { VAULT_DEFAULTS, vaultPromptLines, vaultState } from "./director-vault.mjs";
import { join } from "node:path";

const DIRECTOR_DIRECTORY = join(homedir(), ".config", "react-scan-lens", "director");

export const DIRECTOR_FILES = {
  contexto: { file: "CONTEXTO.md", title: "Contexto del proyecto" },
  progreso: { file: "PROGRESO.md", title: "Progreso" },
  aprendido: { file: "APRENDIDO.md", title: "Aprendido" },
};

const DEFAULT_CONFIG = {
  verifyCommand: "",
  rules: "",
  useRepoDocs: true,
  updateDocs: true,
  // Lo que el director usa en este proyecto. Vacío = nada forzado (Claude igual ve los del proyecto).
  skills: [],
  agents: [],
  // Piezas de ECC (director-ecc.mjs), cada una con su interruptor; las recomendadas vienen prendidas.
  ecc: ECC_DEFAULTS,
  // Vault de Obsidian (director-vault.mjs): por ahora uno aparte, para probar.
  vault: VAULT_DEFAULTS,
};

// Tope de lo que se le pasa al agente de cada archivo en cada pedido: el resto lo lee él si le hace falta.
const MAX_FILE_CHARS = 12_000;
const MAX_HISTORY = 200;
const HISTORY_SHOWN = 8;

const folderFor = (workspaceId) => {
  const safeId = String(workspaceId).replace(/[^a-zA-Z0-9_-]/g, "");
  if (!safeId) throw new Error("Workspace sin id");
  return join(DIRECTOR_DIRECTORY, safeId);
};

const ensureFolder = (workspaceId) => {
  const folder = folderFor(workspaceId);
  mkdirSync(folder, { recursive: true });
  return folder;
};

const writeAtomic = (filePath, text) => {
  const tmp = `${filePath}.${process.pid}.tmp`;
  writeFileSync(tmp, text);
  renameSync(tmp, filePath);
};

const readText = (filePath) => {
  try {
    return readFileSync(filePath, "utf8");
  } catch {
    return "";
  }
};

export const directorConfig = (workspaceId) => {
  try {
    const stored = JSON.parse(readFileSync(join(folderFor(workspaceId), "config.json"), "utf8"));
    return { ...DEFAULT_CONFIG, ...stored, ecc: { ...ECC_DEFAULTS, ...stored.ecc }, vault: { ...VAULT_DEFAULTS, ...stored.vault } };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
};

export const updateDirectorConfig = (workspaceId, patch) => {
  const next = { ...directorConfig(workspaceId) };
  if (typeof patch?.verifyCommand === "string") next.verifyCommand = patch.verifyCommand.trim().slice(0, 300);
  if (typeof patch?.rules === "string") next.rules = patch.rules.slice(0, 4000);
  if (typeof patch?.useRepoDocs === "boolean") next.useRepoDocs = patch.useRepoDocs;
  if (typeof patch?.updateDocs === "boolean") next.updateDocs = patch.updateDocs;
  if (Array.isArray(patch?.skills)) next.skills = patch.skills.filter((x) => typeof x === "string").slice(0, 40);
  if (Array.isArray(patch?.agents)) next.agents = patch.agents.filter((x) => typeof x === "string").slice(0, 40);
  if (patch?.ecc && typeof patch.ecc === "object") {
    next.ecc = { ...next.ecc };
    for (const key of Object.keys(ECC_DEFAULTS)) if (typeof patch.ecc[key] === "boolean") next.ecc[key] = patch.ecc[key];
  }
  if (patch?.vault && typeof patch.vault === "object") {
    next.vault = { ...next.vault };
    if (typeof patch.vault.enabled === "boolean") next.vault.enabled = patch.vault.enabled;
    if (typeof patch.vault.root === "string" && patch.vault.root.trim().startsWith("/")) next.vault.root = patch.vault.root.trim().slice(0, 400);
  }
  writeAtomic(join(ensureFolder(workspaceId), "config.json"), `${JSON.stringify(next, null, 2)}\n`);
  return next;
};

export const writeDirectorFile = (workspaceId, key, text) => {
  const entry = DIRECTOR_FILES[key];
  if (!entry) throw new Error("Archivo desconocido");
  writeAtomic(join(ensureFolder(workspaceId), entry.file), String(text ?? ""));
  return { key, text: String(text ?? "") };
};

const readHistory = (workspaceId) =>
  readText(join(folderFor(workspaceId), "historial.jsonl"))
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        return null;
      }
    })
    .filter(Boolean);

export const appendDirectorHistory = (workspaceId, entry) => {
  const folder = ensureFolder(workspaceId);
  const file = join(folder, "historial.jsonl");
  appendFileSync(file, `${JSON.stringify(entry)}\n`);
  const all = readHistory(workspaceId);
  if (all.length > MAX_HISTORY) writeAtomic(file, `${all.slice(-MAX_HISTORY).map((line) => JSON.stringify(line)).join("\n")}\n`);
};

// En qué paso del ciclo va una corrida, deducido de las herramientas que usa: leer antes de tocar es «ubica», una
// prueba antes del primer cambio es «reproduce», editar el repo es «arregla», una prueba después es «verifica» y
// escribir los archivos del Director o el vault es «documenta».
export const DIRECTOR_STEPS = ["ubica", "reproduce", "arregla", "verifica", "documenta"];
const READ_TOOLS = new Set(["Read", "Grep", "Glob", "LS", "WebFetch", "WebSearch"]);
const EDIT_TOOLS = new Set(["Edit", "Write", "MultiEdit", "NotebookEdit"]);
// By the command that runs, not by file names: `cat carrito.test.mjs` is reading, not testing.
const CHECK_COMMAND = /(^|[\s;&|(])((npm|pnpm|yarn|bun)\s+(run\s+)?(test|lint|typecheck|check|build)\b|(npx\s+)?(vitest|jest|pytest|phpunit|tsc|eslint|biome|oxlint|playwright)\b|node\s+--test\b|(cargo|go)\s+test\b|php\s+artisan\s+test\b|vp\s+(check|lint|build)\b)/;
const WRITES_TO = /(>>?|\btee\b|\bcp\b|\bmv\b|\bmkdir\b|\bsed\s+-i\b)/;

export const newDirectorSteps = (workspaceId) => ({ config: directorConfig(workspaceId), counts: Object.fromEntries(DIRECTOR_STEPS.map((step) => [step, 0])), order: [], current: null, edited: false });

export const trackDirectorStep = (steps, toolName, toolInput) => {
  const { config } = steps;
  const filePath = String(toolInput?.file_path ?? toolInput?.notebook_path ?? "");
  const command = String(toolInput?.command ?? "");
  const isDocs = (text) => text.includes(DIRECTOR_DIRECTORY) || Boolean(config.vault?.root && text.includes(config.vault.root));
  let step = null;
  if (EDIT_TOOLS.has(toolName)) {
    if (isDocs(filePath)) step = !steps.edited && filePath.endsWith(DIRECTOR_FILES.contexto.file) ? "ubica" : "documenta";
    else {
      step = "arregla";
      steps.edited = true;
    }
  } else if (toolName === "Bash") {
    if (isDocs(command) && WRITES_TO.test(command)) step = "documenta";
    else if ((config.verifyCommand && command.includes(config.verifyCommand)) || CHECK_COMMAND.test(command)) step = steps.edited ? "verifica" : "reproduce";
    else if (!steps.edited) step = "ubica";
  } else if (READ_TOOLS.has(toolName) && !steps.edited) step = steps.current === "reproduce" ? "reproduce" : "ubica";
  if (!step) return null;
  steps.counts[step] += 1;
  if (steps.order.at(-1) !== step) steps.order.push(step);
  steps.current = step;
  return step;
};

/** Las reglas y docs que el repo ya trae, para usarlas en vez de inventar otras. */
const repoDocsOf = (projectPath) => {
  if (!projectPath) return [];
  return ["CLAUDE.md", "AGENTS.md", "docs/INDEX.md", "docs/gotchas.md", "MEGAPLAN.md", "docs/_progress.md"].filter((relative) => existsSync(join(projectPath, relative)));
};

/** name y description del frontmatter de un .md de Claude Code (skills, comandos, agentes). */
const frontmatterOf = (filePath) => {
  const text = readText(filePath);
  const block = text.match(/^---\n([\s\S]*?)\n---/);
  const field = (key) => block?.[1].match(new RegExp(`^${key}:\\s*(.+)$`, "m"))?.[1].trim().replace(/^["']|["']$/g, "") ?? "";
  return { name: field("name"), description: field("description") };
};

const listDir = (dir) => {
  try {
    return readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
};

/** Skills y comandos que Claude puede usar en este proyecto: los del repo y los tuyos (~/.claude). */
const skillsFor = (projectPath, withEcc) => {
  const out = new Map();
  const roots = [projectPath ? { dir: join(projectPath, ".claude"), origin: "proyecto" } : null, { dir: join(homedir(), ".claude"), origin: "tuyo" }].filter(Boolean);
  for (const { dir, origin } of roots) {
    for (const entry of listDir(join(dir, "skills"))) {
      const file = join(dir, "skills", entry.name, "SKILL.md");
      if (!existsSync(file)) continue;
      const meta = frontmatterOf(file);
      const name = meta.name || entry.name;
      if (!out.has(name)) out.set(name, { name, description: meta.description.slice(0, 200), kind: "skill", origin });
    }
    for (const entry of listDir(join(dir, "commands"))) {
      if (!entry.name.endsWith(".md")) continue;
      const name = entry.name.replace(/\.md$/, "");
      if (out.has(name)) continue;
      out.set(name, { name, description: frontmatterOf(join(dir, "commands", entry.name)).description.slice(0, 200), kind: "comando", origin });
    }
  }
  if (withEcc) for (const skill of eccSkills()) if (!out.has(skill.name)) out.set(skill.name, skill);
  return [...out.values()].sort((a, b) => a.name.localeCompare(b.name));
};

/** Subagentes: los de Claude Code del proyecto y tuyos (.claude/agents) y los de Workspaces para este workspace. */
const agentsFor = (projectPath, workspaceAgents, withEcc) => {
  const out = new Map();
  const roots = [projectPath ? { dir: join(projectPath, ".claude", "agents"), origin: "proyecto" } : null, { dir: join(homedir(), ".claude", "agents"), origin: "tuyo" }].filter(Boolean);
  for (const { dir, origin } of roots) {
    for (const entry of listDir(dir)) {
      if (!entry.name.endsWith(".md")) continue;
      const meta = frontmatterOf(join(dir, entry.name));
      const name = meta.name || entry.name.replace(/\.md$/, "");
      if (!out.has(name)) out.set(name, { id: name, name, description: meta.description.slice(0, 200), origin });
    }
  }
  for (const agent of workspaceAgents ?? []) {
    if (!out.has(agent.id)) out.set(agent.id, { id: agent.id, name: agent.name ?? agent.id, description: String(agent.description ?? "").slice(0, 200), origin: "workspaces" });
  }
  if (withEcc) for (const agent of eccAgents()) if (!out.has(agent.id)) out.set(agent.id, agent);
  return [...out.values()].sort((a, b) => a.name.localeCompare(b.name));
};

export const directorState = (workspace, workspaceAgents = []) => {
  const folder = folderFor(workspace.id);
  const files = Object.fromEntries(
    Object.entries(DIRECTOR_FILES).map(([key, entry]) => {
      const path = join(folder, entry.file);
      return [key, { title: entry.title, path, text: readText(path) }];
    }),
  );
  const config = directorConfig(workspace.id);
  return {
    workspaceId: workspace.id,
    folder,
    config,
    files,
    repoDocs: repoDocsOf(workspace.path),
    available: { skills: skillsFor(workspace.path, config.ecc.sources), agents: agentsFor(workspace.path, workspaceAgents, config.ecc.sources) },
    history: readHistory(workspace.id).reverse(),
    ecc: eccState(workspace.path),
    vault: vaultState(config.vault, workspace),
  };
};

const cut = (text) => (text.length > MAX_FILE_CHARS ? `${text.slice(0, MAX_FILE_CHARS)}\n…(sigue en el archivo)` : text);

/** El pedido que de verdad lee Claude en modo Director: el ciclo, el contexto de ESTE proyecto y el pedido. */
export const directorPrompt = (workspace, text, workspaceAgents = []) => {
  const state = directorState(workspace, workspaceAgents);
  const { config, files } = state;
  const sinContexto = !files.contexto.text.trim();
  const repoDocs = config.useRepoDocs ? state.repoDocs : [];
  const ecc = eccPromptLines(config.ecc, workspace.path);
  const recientes = state.history.slice(0, HISTORY_SHOWN).map((h) => `- ${new Date(h.endedAt).toISOString().slice(0, 16).replace("T", " ")} · ${h.state} · ${h.title}${h.files?.length ? ` (${h.files.length} archivos)` : ""}`);

  const lines = [
    "<director>",
    `Trabajas en modo Director en el proyecto «${workspace.name}» (workspace ${workspace.id}, carpeta ${workspace.path}).`,
    "Sigue el ciclo completo en cada pedido:",
    "1. Ubica: lee el contexto de abajo y las docs del repo; di qué archivos y módulos vas a tocar y qué más podría afectarse.",
    "2. Reproduce: si es un bug, primero una prueba o verificación que falle.",
    "3. Arregla con el cambio más chico que resuelve el pedido.",
    `4. Verifica: ${[config.verifyCommand ? `corre \`${config.verifyCommand}\`` : null, ecc.verify, config.verifyCommand || ecc.verify ? null : "corre las pruebas y el chequeo de tipos que use el proyecto"].filter(Boolean).join("; además, ")} y no des nada por hecho sin el comando que lo prueba.`,
    "5. Resume corto: qué cambiaste, la evidencia, qué quedó pendiente.",
    "No inventes: si no lo verificaste en el código, dilo. No toques producción, bases reales ni canales reales sin confirmación explícita.",
  ];
  if (config.updateDocs) {
    lines.push(
      "",
      "Al terminar, actualiza los archivos del director de este proyecto (con Edit/Write, rutas exactas):",
      `- ${files.progreso.path}: qué se hizo y qué quedó pendiente (arriba lo más nuevo).`,
      `- ${files.aprendido.path}: sólo si aprendiste algo que evita un error futuro (síntoma → causa → arreglo).`,
      `- ${files.contexto.path}: sólo si cambió algo del proyecto (stack, comandos, estructura).`,
    );
  }
  if (ecc.learn) lines.push("", ecc.learn);
  const vaultLines = vaultPromptLines(config.vault, workspace);
  if (vaultLines.length) lines.push("", ...vaultLines);
  if (ecc.instincts.length) lines.push("", "Instintos que ECC aprendió de este proyecto (confianza entre corchetes); síguelos cuando calcen:", ...ecc.instincts);
  if (sinContexto) {
    lines.push(
      "",
      `Este proyecto todavía no tiene contexto. ANTES del pedido, recorre el repo y escribe ${files.contexto.path} con: qué es, stack, cómo se corre en local, cómo se verifica (pruebas, tipos, lint), estructura de carpetas, módulos principales y reglas que encuentres. Corto y verificado.`,
    );
  }
  if (repoDocs.length) lines.push("", `El repo trae sus propias reglas y docs; léelas y respétalas por sobre lo genérico: ${repoDocs.join(", ")}.`);
  if (config.skills.length) {
    const info = new Map(state.available.skills.map((x) => [x.name, x]));
    lines.push(
      "",
      "Skills y comandos de este proyecto: úsalos (herramienta Skill o /nombre) cuando el pedido calce. Los de ECC no están instalados como plugin: lee su archivo y síguelo:",
      ...config.skills.map((n) => `- ${n}${info.get(n)?.description ? `: ${info.get(n).description}` : ""}${info.get(n)?.origin === "ecc" ? ` (ECC: ${info.get(n).file})` : ""}`),
    );
  }
  if (config.agents.length) {
    const info = new Map(state.available.agents.map((x) => [x.id, x]));
    lines.push(
      "",
      "Delega en estos subagentes cuando corresponda (herramienta Task) y verifica lo que entregan. Para los de ECC lanza un subagente general-purpose y pásale como instrucciones el contenido de su archivo:",
      ...config.agents.map((n) => `- ${info.get(n)?.name ?? n}${info.get(n)?.description ? `: ${info.get(n).description}` : ""}${info.get(n)?.origin === "ecc" ? ` (ECC: ${info.get(n).file})` : ""}`),
    );
  }
  if (config.rules.trim()) lines.push("", "Reglas de este proyecto:", config.rules.trim());
  for (const key of ["contexto", "progreso", "aprendido"]) {
    const t = files[key].text.trim();
    if (t) lines.push("", `## ${files[key].title} (${files[key].path})`, cut(t));
  }
  if (recientes.length) lines.push("", "## Últimas corridas en modo Director", ...recientes);
  lines.push("</director>", "", String(text ?? "").trim() || "Quedas como director de este proyecto. Espera mi pedido.");
  return lines.join("\n");
};
