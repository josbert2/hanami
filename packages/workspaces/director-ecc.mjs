// ECC (github.com/affaan-m/ECC, plugin ecc@ecc) para el Director, por piezas y sin activar el plugin entero (que
// sumaría hooks y cientos de skills a todas las sesiones):
// - fuentes: sus agentes y skills aparecen para elegir en el Director; el agente los usa leyendo su archivo;
// - verificación: el paso «verifica» sigue su verification-loop (build, tipos, lint, pruebas, seguridad, diff);
// - aprender: al cerrar aplica su /learn y deja cada lección en APRENDIDO como «síntoma → causa → arreglo»;
// - instintos: lo que su observador aprendió del proyecto (con confianza) viaja con el pedido; el análisis de las
//   observaciones se corre bajo demanda con Haiku.
import { spawn } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const ECC_ROOTS = [join(homedir(), ".claude", "plugins", "marketplaces", "ecc")];
const HOMUNCULUS = join(process.env.XDG_DATA_HOME || join(homedir(), ".local", "share"), "ecc-homunculus");
const MIN_CONFIDENCE = 0.5;
const MAX_INSTINCTS_IN_PROMPT = 15;
const ANALYZE_LINES = 200;
// A heavy observations file (whole tool outputs) can keep Haiku reading for long: past this, the analysis stops.
const ANALYZE_TIMEOUT_MS = 8 * 60_000;
const ANALYZE_MAX_TURNS = "25";
const analyses = new Map();

export const ECC_DEFAULTS = { sources: true, verify: true, learn: true, instincts: false };

export const eccRoot = () => ECC_ROOTS.find((root) => existsSync(join(root, "skills"))) ?? null;

const readText = (filePath) => {
  try {
    return readFileSync(filePath, "utf8");
  } catch {
    return "";
  }
};

const listDir = (dir) => {
  try {
    return readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
};

const frontmatter = (text) => {
  const block = text.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "";
  const field = (key) => block.match(new RegExp(`^${key}:\\s*(.+)$`, "m"))?.[1].trim().replace(/^["']|["']$/g, "") ?? "";
  return { field, body: text.replace(/^---\n[\s\S]*?\n---\n?/, "").trim() };
};

export const eccSkills = () => {
  const root = eccRoot();
  if (!root) return [];
  return listDir(join(root, "skills")).flatMap((entry) => {
    const file = join(root, "skills", entry.name, "SKILL.md");
    if (!existsSync(file)) return [];
    const { field } = frontmatter(readText(file));
    return [{ name: field("name") || entry.name, description: field("description").slice(0, 200), kind: "skill", origin: "ecc", file }];
  });
};

export const eccAgents = () => {
  const root = eccRoot();
  if (!root) return [];
  return listDir(join(root, "agents")).flatMap((entry) => {
    if (!entry.name.endsWith(".md")) return [];
    const file = join(root, "agents", entry.name);
    const { field } = frontmatter(readText(file));
    const name = field("name") || entry.name.replace(/\.md$/, "");
    return [{ id: `ecc:${name}`, name, description: field("description").slice(0, 200), origin: "ecc", file }];
  });
};

const readProjects = () => {
  try {
    return JSON.parse(readText(join(HOMUNCULUS, "projects.json"))) ?? {};
  } catch {
    return {};
  }
};

// The project ECC's observer registered for this folder (by its root), if any.
const eccProjectOf = (projectPath) => {
  if (!projectPath) return null;
  const entry = Object.entries(readProjects()).find(([, project]) => project && typeof project === "object" && project.root === projectPath);
  return entry ? { id: entry[0], name: entry[1].name ?? entry[0], dir: join(HOMUNCULUS, "projects", entry[0]) } : null;
};

const countLines = (filePath) => {
  try {
    return readText(filePath).split("\n").filter(Boolean).length;
  } catch {
    return 0;
  }
};

const walkMarkdown = (dir) =>
  listDir(dir).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return walkMarkdown(path);
    return entry.name.endsWith(".md") || entry.name.endsWith(".yaml") || entry.name.endsWith(".yml") ? [path] : [];
  });

const readInstincts = (dir) =>
  walkMarkdown(join(dir, "instincts"))
    .flatMap((file) => {
      const { field, body } = frontmatter(readText(file));
      const id = field("id");
      if (!id) return [];
      const action = body.match(/##\s*Action\s*\n+([\s\S]*?)(?:\n##|$)/i)?.[1].trim() ?? body.split("\n").find((line) => line.trim() && !line.startsWith("#")) ?? "";
      return [{ id, trigger: field("trigger"), confidence: Number(field("confidence")) || 0, domain: field("domain"), action: action.slice(0, 300), updatedAt: statSync(file).mtimeMs }];
    })
    .sort((first, second) => second.confidence - first.confidence);

export const eccState = (projectPath) => {
  const root = eccRoot();
  const project = eccProjectOf(projectPath);
  return {
    installed: Boolean(root),
    version: root ? readText(join(root, "VERSION")).trim() : null,
    root,
    project: project ? { id: project.id, name: project.name, observations: countLines(join(project.dir, "observations.jsonl")) } : null,
    instincts: project ? readInstincts(project.dir) : [],
    analysis: project ? (analyses.get(project.id) ?? null) : null,
  };
};

// The lines the Director's prompt gets from ECC, by what's switched on.
export const eccPromptLines = (ecc, projectPath) => {
  const root = eccRoot();
  if (!root) return { verify: null, learn: null, instincts: [] };
  const verify = ecc.verify ? `sigue la verification-loop de ECC (lee ${join(root, "skills", "verification-loop", "SKILL.md")}): build, tipos, lint, pruebas, seguridad y revisión del diff, con los comandos que use este proyecto` : null;
  const learn = ecc.learn
    ? `Antes de cerrar, aplica /learn de ECC (lee ${join(root, "commands", "learn.md")}): por cada problema no trivial que resolviste, agrega a APRENDIDO una línea «- síntoma → causa → arreglo» que nombre el archivo (por ejemplo server.mjs). Nada de lecciones obvias.`
    : null;
  const project = ecc.instincts ? eccProjectOf(projectPath) : null;
  const instincts = project
    ? readInstincts(project.dir)
        .filter((instinct) => instinct.confidence >= MIN_CONFIDENCE)
        .slice(0, MAX_INSTINCTS_IN_PROMPT)
        .map((instinct) => `- [${instinct.confidence.toFixed(1)}] ${instinct.trigger || instinct.id}: ${instinct.action}`)
    : [];
  return { verify, learn, instincts };
};

// Turns the project's observations into instincts once, like ECC's observer does in the background (Haiku).
export const analyzeEccProject = (projectPath, onDone) => {
  const root = eccRoot();
  const project = eccProjectOf(projectPath);
  if (!root || !project) throw new Error("ECC todavía no observó este proyecto");
  if (analyses.get(project.id)?.running) return analyses.get(project.id);
  const observations = join(project.dir, "observations.jsonl");
  const prompt = [
    `Eres el observador de ECC. Sigue las instrucciones de ${join(root, "skills", "continuous-learning-v2", "agents", "observer.md")}.`,
    `Lee las últimas ${ANALYZE_LINES} líneas de ${observations} (con Bash: tail -n ${ANALYZE_LINES}).`,
    `Crea o actualiza instintos del proyecto «${project.name}» en ${join(project.dir, "instincts", "personal")}/ (un archivo .md por instinto, con el frontmatter id, trigger, confidence, domain, source, scope: project, project_id: ${project.id}).`,
    "Solo patrones reales y repetidos; no inventes. Estás en modo --print: escribe los archivos directamente con Write, sin pedir confirmación.",
  ].join("\n");
  const status = { running: true, startedAt: Date.now(), finishedAt: null, error: null };
  analyses.set(project.id, status);
  // The prompt goes in on stdin: --allowedTools takes several values and would swallow it as one more.
  const child = spawn("claude", ["--model", process.env.ECC_OBSERVER_MODEL || "haiku", "--max-turns", ANALYZE_MAX_TURNS, "--print", "--allowedTools", "Read,Write,Bash(tail:*),Glob"], {
    cwd: project.dir,
    env: { ...process.env, ECC_SKIP_OBSERVE: "1", ECC_HOOK_PROFILE: "minimal" },
    stdio: ["pipe", "ignore", "pipe"],
  });
  child.stdin.end(prompt);
  const timer = setTimeout(() => {
    if (!status.running) return;
    child.kill("SIGTERM");
    Object.assign(status, { running: false, finishedAt: Date.now(), error: "Tardó más de 8 minutos; lo detuve. Vuelve a intentarlo más tarde." });
    onDone?.();
  }, ANALYZE_TIMEOUT_MS);
  timer.unref();
  let stderr = "";
  child.stderr.on("data", (chunk) => {
    stderr = (stderr + chunk).slice(-600);
  });
  child.on("error", (error) => {
    Object.assign(status, { running: false, finishedAt: Date.now(), error: error.message });
    onDone?.();
  });
  child.on("close", (code) => {
    clearTimeout(timer);
    if (!status.running) return;
    Object.assign(status, { running: false, finishedAt: Date.now(), error: code === 0 ? null : stderr.trim() || `terminó con código ${code}` });
    onDone?.();
  });
  return status;
};
