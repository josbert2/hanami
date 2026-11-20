// Poteto (la charla de Lauren, «De slop a oro»): cada error de un agente se corrige una sola vez, como un check
// determinístico (regla de lint, test o tipo) en vez de otra línea en AGENTS.md. Por workspace guarda los errores
// convertidos en ~/.config/react-scan-lens/poteto/<id>.json, detecta el lint del repo, lo corre y cuenta cuántas
// veces salta cada regla. También lleva el resto de la charla: reglas base listas para activar (sin useEffect, sin
// comentarios), la prueba de cada cambio en el navegador con capturas y video, y rondas de QA después de cada release.
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

const POTETO_DIRECTORY = join(homedir(), ".config", "react-scan-lens", "poteto");
const CLAUDE_PROJECTS_DIRECTORY = join(homedir(), ".claude", "projects");
const LINT_TIMEOUT_MS = 180_000;
const OUTPUT_TAIL_CHARS = 4000;
const RULE_MARK = "POTETO-REGLA:";
const EVIDENCE_DIRECTORY = join(POTETO_DIRECTORY, "evidencia");
const EVIDENCE_FOLDERS_SHOWN = 6;
const EVIDENCE_FILES_SHOWN = 8;
const QA_ROUNDS_SHOWN = 5;
const SUGGESTIONS_KEPT = 30;
const SUGGESTION_MAX_CHARS = 1200;
export const EVIDENCE_TYPES = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif", webm: "video/webm", mp4: "video/mp4" };

const statePath = (workspaceId) => join(POTETO_DIRECTORY, `${workspaceId}.json`);

const readState = (workspaceId) => {
  try {
    const saved = JSON.parse(readFileSync(statePath(workspaceId), "utf8"));
    return {
      command: saved.command ?? "",
      entries: Array.isArray(saved.entries) ? saved.entries : [],
      lastRun: saved.lastRun ?? null,
      appUrl: saved.appUrl ?? "",
      qa: { onRelease: false, lastTag: null, rounds: [], ...saved.qa },
      suggestions: Array.isArray(saved.suggestions) ? saved.suggestions : [],
    };
  } catch {
    return { command: "", entries: [], lastRun: null, appUrl: "", qa: { onRelease: false, lastTag: null, rounds: [] }, suggestions: [] };
  }
};

const writeState = (workspaceId, state) => {
  mkdirSync(POTETO_DIRECTORY, { recursive: true });
  writeFileSync(statePath(workspaceId), JSON.stringify(state, null, 2));
};

const readPackage = (path) => {
  try {
    return JSON.parse(readFileSync(join(path, "package.json"), "utf8"));
  } catch {
    return null;
  }
};

const packageRunner = (path) => {
  if (existsSync(join(path, "pnpm-lock.yaml"))) return "pnpm";
  if (existsSync(join(path, "bun.lock")) || existsSync(join(path, "bun.lockb"))) return "bun";
  if (existsSync(join(path, "yarn.lock"))) return "yarn";
  return "npm";
};

const hasAny = (path, names) => names.some((name) => existsSync(join(path, name)));

// What one folder lints with, and the command that runs it. The package's own "lint" script wins: it's what the team runs.
const linterIn = (path) => {
  const manifest = readPackage(path);
  const dependencies = { ...manifest?.dependencies, ...manifest?.devDependencies };
  const tool = hasAny(path, [".oxlintrc.json", "oxlint.json"]) || dependencies.oxlint || dependencies["vite-plus"]
    ? "oxlint"
    : hasAny(path, ["biome.json", "biome.jsonc"])
      ? "biome"
      : hasAny(path, ["eslint.config.js", "eslint.config.mjs", "eslint.config.ts", "eslint.config.cjs", ".eslintrc", ".eslintrc.json", ".eslintrc.js", ".eslintrc.cjs"]) || dependencies.eslint
        ? "eslint"
        : hasAny(path, ["ruff.toml"])
          ? "ruff"
          : null;
  const runner = packageRunner(path);
  if (manifest?.scripts?.lint) return { tool: tool ?? "script", command: runner === "npm" ? "npm run lint --silent" : `${runner} run lint` };
  if (tool === "oxlint") return { tool, command: dependencies["vite-plus"] ? "npx vp lint" : "npx oxlint" };
  if (tool === "biome") return { tool, command: "npx biome lint ." };
  if (tool === "eslint") return { tool, command: "npx eslint ." };
  if (tool === "ruff") return { tool, command: "ruff check ." };
  return null;
};

// A workspace can be a package inside a monorepo whose lint lives at the root: look up to the git root.
export const detectLinter = (path) => {
  for (let folder = path; ; folder = dirname(folder)) {
    const found = linterIn(folder);
    if (found) return { ...found, cwd: folder };
    if (existsSync(join(folder, ".git")) || dirname(folder) === folder) return { tool: null, command: "", cwd: path };
  }
};

const ANSI = /\u001b\[[0-9;]*[A-Za-z]/g;
const OXLINT_LINE = /^\s*([x×!⚠])\s+([\w@./-]+\([\w@./-]+\))/;
const ESLINT_LINE = /^\s+\d+:\d+\s+(error|warning)\s+.+?\s{2,}([@\w./-]+)\s*$/;
const BIOME_LINE = /\s(lint\/[\w/]+)\s/;
const RUFF_LINE = /:\d+:\d+:\s+([A-Z]+\d+)\s/;

// Counts per rule from the linter's human output (oxlint, eslint stylish, biome or ruff): no format flags to guess.
export const countRules = (output) => {
  const rules = new Map();
  const add = (rule, severity) => {
    const current = rules.get(rule) ?? { rule, count: 0, severity };
    current.count += 1;
    if (severity === "error") current.severity = "error";
    rules.set(rule, current);
  };
  for (const raw of output.replace(ANSI, "").split("\n")) {
    const oxlint = raw.match(OXLINT_LINE);
    if (oxlint) {
      add(oxlint[2], oxlint[1] === "x" || oxlint[1] === "×" ? "error" : "warning");
      continue;
    }
    const eslint = raw.match(ESLINT_LINE);
    if (eslint) {
      add(eslint[2], eslint[1]);
      continue;
    }
    const biome = raw.match(BIOME_LINE);
    if (biome) {
      add(biome[1], "error");
      continue;
    }
    const ruff = raw.match(RUFF_LINE);
    if (ruff) add(ruff[1], "error");
  }
  return [...rules.values()].toSorted((a, b) => b.count - a.count);
};

const running = new Set();

export const runPotetoLint = (workspace, onDone) => {
  if (running.has(workspace.id)) return;
  const state = readState(workspace.id);
  const detected = detectLinter(workspace.path);
  const command = state.command || detected.command;
  if (!command) throw new Error("No encontré con qué lintear este repo. Escribe el comando a mano.");
  running.add(workspace.id);
  const startedAt = Date.now();
  let output = "";
  const child = spawn(command, { cwd: detected.cwd, shell: true, env: { ...process.env, FORCE_COLOR: "0", NO_COLOR: "1", CI: "1" } });
  const collect = (chunk) => {
    output += chunk.toString();
  };
  child.stdout.on("data", collect);
  child.stderr.on("data", collect);
  const timer = setTimeout(() => child.kill("SIGTERM"), LINT_TIMEOUT_MS);
  const finish = (exitCode, error) => {
    clearTimeout(timer);
    running.delete(workspace.id);
    const rules = countRules(output);
    const timedOut = Date.now() - startedAt >= LINT_TIMEOUT_MS;
    const next = readState(workspace.id);
    next.lastRun = {
      command,
      startedAt,
      endedAt: Date.now(),
      exitCode,
      total: rules.reduce((sum, rule) => sum + rule.count, 0),
      rules,
      error: error ?? (timedOut ? `El lint tardó más de ${LINT_TIMEOUT_MS / 1000} s y lo corté.` : exitCode !== 0 && !rules.length ? "El lint falló sin reportar reglas: revisa la salida." : null),
      tail: output.replace(ANSI, "").slice(-OUTPUT_TAIL_CHARS),
    };
    writeState(workspace.id, next);
    onDone?.();
  };
  child.on("error", (error) => finish(null, error.message));
  child.on("close", (exitCode) => finish(exitCode, null));
};

const transcriptPath = (workspace, sessionId) => join(CLAUDE_PROJECTS_DIRECTORY, workspace.path.replace(/[^a-zA-Z0-9]/g, "-"), `${sessionId}.jsonl`);

const transcriptText = (workspace, sessionId) => {
  try {
    return readFileSync(transcriptPath(workspace, sessionId), "utf8").replaceAll("\\n", "\n");
  } catch {
    return "";
  }
};

// The rule names the agent reported at the end of its session, read from the transcript: "POTETO-REGLA: <regla>" for a
// single error, "POTETO-REGLA[<id>]: <regla>" per rule when it applied several global ones at once.
const reportedRules = (workspace, sessionId) => {
  const found = {};
  for (const match of transcriptText(workspace, sessionId).matchAll(/POTETO-REGLA(?:\[([\w-]+)\])?:[ \t]*([^\n"]+)/g)) {
    const name = match[2].replace(/[`*]/g, "").trim();
    if (name && !/^<.*>$/.test(name)) found[match[1] ?? ""] = name;
  }
  return found;
};

// "POTETO-QA: 3 encontrados, 2 corregidos" at the end of a QA round.
const reportedQa = (workspace, sessionId) => {
  const match = [...transcriptText(workspace, sessionId).matchAll(/POTETO-QA:[ \t]*(\d+)[^\d\n]+(\d+)/g)].at(-1);
  return match ? { found: Number(match[1]), fixed: Number(match[2]) } : null;
};

// Ready-made rules from the talk: the parts of the code where agents go wrong most often, banned outright.
export const POTETO_PRESETS = [
  {
    id: "no-use-effect",
    title: "Sin useEffect",
    detail: "Los agentes lo usan para copiar props al estado, sincronizar o pedir datos. Prohibido, salvo un hook propio con nombre explícito.",
    error: "Usó useEffect de React para derivar estado, sincronizar props o pedir datos. Prohíbe importar y llamar useEffect directamente (no-restricted-imports o no-restricted-syntax); los efectos reales van en un hook propio con nombre explícito (por ejemplo useMountEffect) y el resto se calcula al renderizar o con la librería de datos del repo. Si el repo no usa React, no aplica.",
  },
  {
    id: "no-cross-process",
    title: "Sin importar entre procesos",
    detail: "Que el código del servidor no llegue al cliente ni el de main al renderer: la importación falla en el lint.",
    error: "Importó código de otro proceso o capa (del servidor en el cliente, del proceso main en el renderer, de un paquete interno en otro, o al revés). Haz que esas importaciones fallen en el lint: no-restricted-imports con patrones por carpeta, o la regla de límites del linter (import/no-restricted-paths, boundaries o la equivalente), con un mensaje que diga por dónde se comunica cada capa. Si el repo tiene una sola capa, no aplica.",
  },
  {
    id: "no-comments",
    title: "Sin comentarios",
    detail: "Los agentes los usan para justificar workarounds. Solo quedan los de documentación y las directivas de herramientas.",
    error: "Dejó comentarios que justifican workarounds o repiten lo que dice el código. Prohíbe los comentarios en el código (una regla que solo permita JSDoc o docstrings de API pública y directivas de herramientas como @ts-expect-error con motivo o /* @vite-ignore */) y borra los existentes que no sean de ese tipo.",
  },
  {
    id: "no-any",
    title: "Sin any ni @ts-ignore",
    detail: "Callar al compilador esconde el error en vez de arreglarlo.",
    error: "Usó any, as any o @ts-ignore para callar al compilador. Prohíbe any explícito y @ts-ignore (@ts-expect-error solo con descripción) y tipa bien los casos existentes. Si el repo no usa TypeScript, aplica el equivalente del lenguaje (por ejemplo # type: ignore en Python).",
  },
  {
    id: "no-inline-disable",
    title: "Sin apagar el lint en línea",
    detail: "Un eslint-disable deja pasar justo lo que la regla quería frenar.",
    error: "Desactivó reglas de lint en línea (eslint-disable, oxlint-disable, biome-ignore, noqa) para que el check pase. Activa la regla que reporta directivas de desactivación sin motivo o prohibidas (por ejemplo reportUnusedDisableDirectives y no-restricted-syntax sobre comentarios, o la opción equivalente del linter) y arregla de verdad los casos existentes.",
  },
];

const GLOBAL_ID = "_global";

const readGlobal = () => {
  try {
    const saved = JSON.parse(readFileSync(statePath(GLOBAL_ID), "utf8"));
    return { autoApply: saved.autoApply ?? true, verify: saved.verify ?? false, rules: Array.isArray(saved.rules) ? saved.rules : [] };
  } catch {
    return { autoApply: true, verify: false, rules: [] };
  }
};

const writeGlobal = (global) => {
  mkdirSync(POTETO_DIRECTORY, { recursive: true });
  writeFileSync(statePath(GLOBAL_ID), JSON.stringify(global, null, 2));
};

const newId = (prefix) => `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export const addGlobalRule = ({ error, example, presetId = null }) => {
  const global = readGlobal();
  const rule = { id: newId("g"), createdAt: Date.now(), error: String(error).trim(), example: String(example ?? "").trim(), presetId };
  global.rules.push(rule);
  writeGlobal(global);
  return rule;
};

export const removeGlobalRule = (ruleId) => {
  const global = readGlobal();
  global.rules = global.rules.filter((rule) => rule.id !== ruleId);
  writeGlobal(global);
};

export const setPotetoPreset = (presetId, isOn) => {
  const preset = POTETO_PRESETS.find((candidate) => candidate.id === presetId);
  if (!preset) throw new Error("No conozco esa regla base.");
  const global = readGlobal();
  const has = global.rules.some((rule) => rule.presetId === presetId);
  if (isOn && !has) addGlobalRule({ error: preset.error, presetId });
  if (!isOn && has) writeGlobal({ ...global, rules: global.rules.filter((rule) => rule.presetId !== presetId) });
};

export const setPotetoVerify = (workspaceId, { enabled, appUrl }) => {
  if (enabled !== undefined) writeGlobal({ ...readGlobal(), verify: Boolean(enabled) });
  if (appUrl !== undefined) {
    const state = readState(workspaceId);
    state.appUrl = String(appUrl).trim();
    writeState(workspaceId, state);
  }
};

const currentTag = (path) => {
  try {
    return execFileSync("git", ["describe", "--tags", "--abbrev=0"], { cwd: path, timeout: 5000, stdio: ["ignore", "pipe", "ignore"] }).toString().trim() || null;
  } catch {
    return null;
  }
};

export const setPotetoQaOnRelease = (workspace, onRelease) => {
  const state = readState(workspace.id);
  // Starts from the tag the repo has now, so turning it on doesn't fire a round for an old release.
  state.qa = { ...state.qa, onRelease: Boolean(onRelease), lastTag: currentTag(workspace.path) };
  writeState(workspace.id, state);
};

// The release watcher asks this every few minutes: the new tag when the repo got one since the last look.
export const newReleaseTag = (workspace) => {
  const state = readState(workspace.id);
  if (!state.qa.onRelease) return null;
  const tag = currentTag(workspace.path);
  if (!tag || tag === state.qa.lastTag) return null;
  const previous = state.qa.lastTag;
  state.qa.lastTag = tag;
  writeState(workspace.id, state);
  return previous === null ? null : tag;
};

export const addQaRound = (workspaceId, round) => {
  const state = readState(workspaceId);
  state.qa.rounds.push({ id: newId("q"), createdAt: Date.now(), tag: null, runId: null, sessionId: null, found: null, fixed: null, ...round });
  writeState(workspaceId, state);
};

export const evidenceDirectory = (workspaceId) => join(EVIDENCE_DIRECTORY, workspaceId);

const safeSegment = (value) => typeof value === "string" && /^[\w][\w.-]*$/.test(value) && !value.includes("..");

export const evidenceFile = (workspaceId, folder, file) => {
  if (!safeSegment(workspaceId) || !safeSegment(folder) || !safeSegment(file)) return null;
  const extension = file.split(".").at(-1).toLowerCase();
  const path = join(evidenceDirectory(workspaceId), folder, file);
  return EVIDENCE_TYPES[extension] && existsSync(path) ? { path, type: EVIDENCE_TYPES[extension] } : null;
};

// The newest evidence folders the agents left: captures and videos of what they tried in the browser.
const listEvidence = (workspaceId) => {
  const root = evidenceDirectory(workspaceId);
  let folders;
  try {
    folders = readdirSync(root, { withFileTypes: true }).filter((entry) => entry.isDirectory() && safeSegment(entry.name));
  } catch {
    return [];
  }
  return folders
    .map((folder) => {
      const path = join(root, folder.name);
      const files = readdirSync(path)
        .filter((file) => safeSegment(file) && EVIDENCE_TYPES[file.split(".").at(-1).toLowerCase()])
        .map((file) => ({ name: file, kind: EVIDENCE_TYPES[file.split(".").at(-1).toLowerCase()].split("/")[0], at: statSync(join(path, file)).mtimeMs }))
        .toSorted((a, b) => a.at - b.at);
      return { folder: folder.name, at: Math.max(statSync(path).mtimeMs, ...files.map((file) => file.at)), count: files.length, files: files.slice(0, EVIDENCE_FILES_SHOWN) };
    })
    .filter((folder) => folder.count)
    .toSorted((a, b) => b.at - a.at)
    .slice(0, EVIDENCE_FOLDERS_SHOWN);
};

export const setGlobalAutoApply = (autoApply) => writeGlobal({ ...readGlobal(), autoApply: Boolean(autoApply) });

const isLive = (state) => state === "working" || state === "approval";

export const potetoState = (workspace, runs) => {
  const state = readState(workspace.id);
  let changed = false;
  for (const entry of state.entries) {
    if (!entry.sessionId && entry.runId) {
      const live = runs.get(entry.runId);
      if (live?.sessionId) {
        entry.sessionId = live.sessionId;
        changed = true;
      }
    }
    if (!entry.rule && entry.sessionId) {
      const reported = reportedRules(workspace, entry.sessionId);
      const rule = (entry.globalId && reported[entry.globalId]) || reported[""];
      if (rule) {
        entry.rule = rule;
        changed = true;
      }
    }
  }
  for (const round of state.qa.rounds) {
    if (!round.sessionId && round.runId && runs.get(round.runId)?.sessionId) {
      round.sessionId = runs.get(round.runId).sessionId;
      changed = true;
    }
    if (round.found === null && round.sessionId) {
      const result = reportedQa(workspace, round.sessionId);
      if (result) {
        Object.assign(round, result);
        changed = true;
      }
    }
  }
  if (changed) writeState(workspace.id, state);
  const detected = detectLinter(workspace.path);
  const runStateOf = (entry) => (entry.runId && runs.has(entry.runId) ? runs.get(entry.runId).state : null);
  const entries = state.entries.map((entry) => ({ ...entry, globalId: entry.globalId ?? null, runState: runStateOf(entry) }));
  const global = readGlobal();
  return {
    workspaceId: workspace.id,
    detected,
    command: state.command,
    isRunning: running.has(workspace.id),
    lastRun: state.lastRun,
    entries: entries.toReversed(),
    presets: POTETO_PRESETS.map(({ id, title, detail }) => ({ id, title, detail, isOn: global.rules.some((rule) => rule.presetId === id) })),
    verify: { enabled: global.verify, appUrl: state.appUrl, folder: evidenceDirectory(workspace.id) },
    evidence: listEvidence(workspace.id),
    suggestions: state.suggestions.filter((suggestion) => suggestion.status === "open").toReversed(),
    qa: {
      onRelease: state.qa.onRelease,
      lastTag: state.qa.lastTag,
      rounds: state.qa.rounds.slice(-QA_ROUNDS_SHOWN).toReversed().map((round) => ({ ...round, runState: runStateOf(round) })),
    },
    global: {
      autoApply: global.autoApply,
      rules: global.rules.map((rule) => {
        const entry = entries.findLast((candidate) => candidate.globalId === rule.id);
        return { ...rule, presetId: rule.presetId ?? null, status: !entry ? "pending" : isLive(entry.runState) ? "applying" : entry.rule ? "applied" : entry.runState === null && !entry.sessionId ? "pending" : "unreported", appliedRule: entry?.rule ?? null };
      }),
    },
  };
};

export const pendingGlobalRules = (workspace, runs) => {
  const pending = new Set(potetoState(workspace, runs).global.rules.filter((rule) => rule.status === "pending").map((rule) => rule.id));
  return readGlobal().rules.filter((rule) => pending.has(rule.id));
};

export const isGlobalAutoApply = () => readGlobal().autoApply;

// A follow-up that reads like correcting the agent ("te dije que no…", "eso está mal", "no uses…") becomes a
// suggestion to accept: Poteto never turns it into a rule on its own, since a rule changes the repo.
const CORRECTION = /\b(te dije|ya te (dije|ped[ií])|otra vez lo mismo|de nuevo lo mismo|eso (est[aá]|qued[oó]) mal|est[aá] mal|no (era|es) (as[ií]|eso)|no (uses|hagas|pongas|agregues|toques|cambies|inventes|borres|dejes)|nunca (uses|hagas|pongas|dejes)|deja de|no deber[ií]as|por qu[eé] (usaste|pusiste|hiciste|agregaste|cambiaste|borraste|dejaste)|no quiero (que|ese|esa|eso|esos)|no me (gusta|sirve)|incorrecto|te equivocaste|rompiste|sigue (igual|mal|sin)|don'?t|stop (using|doing)|wrong)\b/i;

export const looksLikeCorrection = (text) => {
  const clean = String(text ?? "").trim();
  return clean.length >= 8 && clean.length <= 4000 && CORRECTION.test(clean);
};

export const addPotetoSuggestion = (workspaceId, { sessionId, text }) => {
  const state = readState(workspaceId);
  const clean = String(text).trim().slice(0, SUGGESTION_MAX_CHARS);
  if (state.suggestions.some((suggestion) => suggestion.sessionId === sessionId && suggestion.text === clean)) return null;
  const suggestion = { id: newId("s"), createdAt: Date.now(), sessionId, text: clean, status: "open" };
  state.suggestions = [...state.suggestions, suggestion].slice(-SUGGESTIONS_KEPT);
  writeState(workspaceId, state);
  return suggestion;
};

// Las correcciones que el usuario le hizo a un agente desde una fecha: el repaso semanal de un bot aprende de ellas.
export const recentCorrections = (workspaceId, since) =>
  readState(workspaceId)
    .suggestions.filter((suggestion) => suggestion.createdAt >= since)
    .map((suggestion) => suggestion.text);

export const closePotetoSuggestion = (workspaceId, suggestionId, status) => {
  const state = readState(workspaceId);
  const suggestion = state.suggestions.find((candidate) => candidate.id === suggestionId);
  if (!suggestion) return null;
  suggestion.status = status;
  writeState(workspaceId, state);
  return suggestion;
};

export const setPotetoCommand = (workspaceId, command) => {
  const state = readState(workspaceId);
  state.command = String(command ?? "").trim();
  writeState(workspaceId, state);
};

export const addPotetoEntry = (workspaceId, entry) => {
  const state = readState(workspaceId);
  state.entries.push({ id: newId("p"), createdAt: Date.now(), rule: null, sessionId: null, globalId: null, ...entry });
  writeState(workspaceId, state);
};

export const removePotetoEntry = (workspaceId, entryId) => {
  const state = readState(workspaceId);
  state.entries = state.entries.filter((entry) => entry.id !== entryId);
  writeState(workspaceId, state);
};

const HOW_TO = (command) => `Cómo hacerlo:
1. Lee la configuración de lint del repo${command ? ` (se corre con \`${command}\`)` : ""} y busca casos reales del error en el código.
2. Prefiere eliminar el problema desde el diseño: una mejor API o arquitectura que lo vuelva imposible. Si no se puede, escribe una regla de lint: primero con lo que ya trae el linter (no-restricted-syntax, no-restricted-imports y similares); si no alcanza, una regla propia. Si el lint no puede expresarlo, un test o un tipo.
3. El mensaje de la regla le dice al próximo agente cómo arreglar la causa de fondo, no cómo esquivarla.
4. Limpia los casos viejos hasta que el lint pase con la regla activa.
5. No agregues comentarios que justifiquen excepciones ni desactives la regla en línea.
6. Corre el lint y los tests y muestra el resultado.`;

export const potetoPrompt = (workspace, { error, example }, command, correction = null) => `Poteto: un agente cometió este error en ${workspace.name}. Corrígelo una sola vez y para siempre, como un check determinístico, no como una instrucción más en CLAUDE.md o AGENTS.md.

${correction ? "Lo que dijo el usuario al corregirlo" : "El error"}:
${String(error).trim()}
${example?.trim() ? `\nEjemplo de lo que hizo:\n${example.trim()}\n` : ""}${correction ? `\nLa corrección viene de la sesión ${correction.sessionId}. Lee su transcript (${transcriptPath(workspace, correction.sessionId)}) alrededor de ese mensaje para entender qué hizo mal el agente exactamente y en qué archivos; la regla sale de eso, no solo de las palabras del usuario. Si en realidad no fue un error que un check pueda frenar (un cambio de gusto, un pedido nuevo), dilo y no escribas ninguna regla.\n` : ""}
${HOW_TO(command)}

Termina tu último mensaje con una línea exacta: ${RULE_MARK} <nombre de la regla, test o tipo que agregaste>`;

export const potetoApplyPrompt = (workspace, rules, command) => `Poteto: estos son errores que los agentes ya cometieron en otros proyectos del usuario. Llévalos a ${workspace.name} como checks determinísticos (regla de lint, test o tipo), para que acá no pasen nunca. Si alguno no aplica a este stack (por ejemplo, una regla de React en un repo sin React), sáltalo y dilo.

${rules.map((rule, index) => `${index + 1}. [${rule.id}] ${rule.error}${rule.example ? `\n   Ejemplo: ${rule.example}` : ""}`).join("\n")}

${HOW_TO(command)}

Termina tu último mensaje con una línea por error, exacta: ${RULE_MARK.slice(0, -1)}[<id>]: <nombre de la regla, test o tipo que agregaste>. Para los que saltaste: ${RULE_MARK.slice(0, -1)}[<id>]: no aplica`;

const stamp = () => new Date().toISOString().slice(0, 16).replace(/\D/g, "").replace(/^(\d{8})/, "$1-");

const appLine = (appUrl) => (appUrl ? `La app corre en ${appUrl}; si no responde, levántala con el script de dev del repo.` : "Levanta la app con el script de dev del repo si no está corriendo.");

// Appended to every session's system prompt while «Probar en el navegador» is on (server.mjs → startRun).
export const verifyRules = (workspace) => {
  if (!readGlobal().verify) return "";
  const { appUrl } = readState(workspace.id);
  return `Poteto, prueba en el navegador: cuando cambies algo que se ve o se usa en la app (pantallas, rutas, formularios, estilos), pruébalo tú mismo antes de dar la tarea por terminada. La revisión del usuario es mirar tu evidencia, no leer el diff.
- ${appLine(appUrl)}
- Recorre el cambio como lo haría el usuario con Playwright (el del repo, o npx playwright), en un navegador aparte: no uses ni cierres las pestañas del usuario.
- Guarda la evidencia en ${evidenceDirectory(workspace.id)}/<AAAAMMDD-HHMM>-<tema-en-kebab-case>/: capturas PNG del resultado (y del antes si cambia algo visible) y, si hay interacción, un video corto con recordVideo de Playwright en webm. Nada de eso va al repo.
- Si algo falla en la prueba, arréglalo y vuelve a probar. Al final di qué probaste y en qué carpeta quedó la evidencia.
- Los cambios que no tocan la app (docs, configuración, scripts) no necesitan esta prueba.`;
};

export const qaPrompt = (workspace, { tag, hasTareas }) => {
  const { appUrl } = readState(workspace.id);
  return `Poteto, ronda de QA${tag ? ` del release ${tag}` : ""} en ${workspace.name}: usa la app como la usaría una persona, encuentra bugs y corrígelos tú mismo.

1. ${appLine(appUrl)} Lee el README y las rutas para saber cuáles son los flujos principales.
2. Recórrelos con Playwright en un navegador aparte (no uses las pestañas del usuario). Prueba también los bordes: formularios vacíos o con textos largos, doble clic, volver atrás, recargar a mitad de camino, pantalla angosta, sin datos.
3. Guarda la evidencia en ${evidenceDirectory(workspace.id)}/${stamp()}-qa${tag ? `-${tag.replace(/[^\w.-]/g, "-")}` : ""}/: una captura PNG por bug y un video webm (recordVideo) del flujo donde aparece.
4. Por cada bug: ${hasTareas ? "anótalo en Tareas con crear_tarea, " : ""}corrígelo con el cambio mínimo, agrega un test que lo hubiera atrapado y vuelve a probarlo en el navegador${hasTareas ? "; después marca la tarea como Hecho con un comentario corto" : ""}.
5. Si el bug es un tipo de error que un agente podría repetir, conviértelo además en una regla de lint con un mensaje que explique el arreglo, y nómbrala.
6. No toques datos reales ni nada fuera del repo. Si un flujo necesita una cuenta, usa las de prueba del entorno local; si no hay, sáltalo y dilo.

Al final, una lista corta: cada bug, si quedó corregido y con qué test o regla. Termina tu último mensaje con una línea exacta: POTETO-QA: <bugs encontrados> encontrados, <bugs corregidos> corregidos`;
};
