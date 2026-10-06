// Agent pages and the Mentor. Every saved prompt becomes a version (agent-versions.json); the Mentor reads the
// Claude Code transcripts (~/.claude/projects/*/*.jsonl) for calls to the agents it watches, looks at what the user
// said after each result and, with `claude` (Agent SDK, default model), proposes changes to an agent's instructions
// or memory (agent-suggestions.json). A correction seen in one session waits as a comment (agent-comments.json)
// until another session confirms it. Off by default: with enabled=false nothing runs, not by schedule nor by hook.
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { open } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, join } from "node:path";
import { query } from "@anthropic-ai/claude-agent-sdk";
import { listAgents, updateAgent } from "./agents.mjs";
import { profileEnv } from "./profiles.mjs";

const CONFIG_DIRECTORY = join(homedir(), ".config", "react-scan-lens");
const PROJECTS_DIRECTORY = join(homedir(), ".claude", "projects");
const SKILLS_DIRECTORY = join(homedir(), ".claude", "skills");
// The Mentor's own Claude runs happen here (and don't persist a session), so they never feed the next analysis.
const MENTOR_CWD = join(homedir(), ".local", "share", "lens-workspaces", "mentor");
const FILES = { versions: "agent-versions.json", suggestions: "agent-suggestions.json", comments: "agent-comments.json", mentor: "mentor.json", cursor: "mentor-cursor.json" };
const VERSIONS_PER_AGENT = 40;
const VERSION_MERGE_MS = 2 * 60_000;
const DAY_MS = 86_400_000;
const FIRST_RUN_LOOKBACK_MS = 7 * DAY_MS;
const RECENT_FILE_MS = 30 * 60_000;
const PROMPT_CHARS = 1200;
const RESULT_CHARS = 1200;
const FOLLOWUP_CHARS = 600;
const FOLLOWUPS = 3;
const CALLS_PER_SESSION = 6;
const MATERIAL_MAX_CHARS = 40_000;
const READ_CHUNK = 1 << 20;
const SESSION_END_DELAY_MS = 90_000;
export const DEFAULT_MENTOR_CONFIG = { enabled: false, schedule: "manual", watch: "all", mode: "ask", maxSessions: 12, timeoutSec: 180, suggestOnFinish: false };
const SCHEDULES = new Set(["manual", "session-end", "nightly"]);
const MODES = new Set(["ask", "memory", "auto"]);

const read = (name, fallback) => {
  try {
    return JSON.parse(readFileSync(join(CONFIG_DIRECTORY, name), "utf8"));
  } catch {
    return fallback;
  }
};
const write = (name, value) => {
  mkdirSync(CONFIG_DIRECTORY, { recursive: true });
  writeFileSync(join(CONFIG_DIRECTORY, name), `${JSON.stringify(value, null, 2)}\n`);
};
const newId = (prefix) => `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const fold = (text) => String(text ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const clip = (text, max) => {
  const clean = String(text ?? "").replace(/\s+\n/g, "\n").trim();
  return clean.length > max ? `${clean.slice(0, max)}…` : clean;
};
// Same idea said twice: equal once folded, or one inside the other when both are long enough to mean something.
const sameIdea = (first, second) => {
  const a = fold(first), b = fold(second);
  if (!a || !b) return false;
  return a === b || (a.length > 24 && b.length > 24 && (a.includes(b) || b.includes(a)));
};
const findAgent = (agentId) => listAgents().find((agent) => agent.id === agentId);

// ── Versions ────────────────────────────────────────────────────────────────────────────────────

export const listVersions = (agentId) => read(FILES.versions, []).filter((version) => version.agentId === agentId).sort((first, second) => first.n - second.n);

const recordVersion = (agentId, before, after, { author = "tu", note = "", merge = true } = {}) => {
  let all = read(FILES.versions, []);
  let mine = all.filter((version) => version.agentId === agentId).sort((first, second) => first.n - second.n);
  // The first change also keeps what there was before, so it can be restored.
  if (!mine.length && typeof before === "string") {
    const base = { id: newId("v"), agentId, n: 1, prompt: before, author: "base", note: "Como estaba antes", at: Date.now() };
    all.push(base);
    mine = [base];
  }
  const last = mine.at(-1);
  // Typing in bursts doesn't make a version per pause: your edits within a couple of minutes go in the same one.
  if (merge && author === "tu" && last && last.author === "tu" && last.merge && Date.now() - last.at < VERSION_MERGE_MS) {
    last.prompt = after;
    last.at = Date.now();
    const previous = mine.at(-2);
    if (previous && previous.prompt === after) all = all.filter((version) => version.id !== last.id);
  } else {
    all.push({ id: newId("v"), agentId, n: (last?.n ?? 0) + 1, prompt: after, author, note, at: Date.now(), merge: merge && author === "tu" });
  }
  const kept = all.filter((version) => version.agentId === agentId).sort((first, second) => first.n - second.n).slice(-VERSIONS_PER_AGENT);
  write(FILES.versions, [...all.filter((version) => version.agentId !== agentId), ...kept]);
};

// Every prompt change that goes through here leaves a version.
export const updateAgentWithHistory = (agentId, input, { author = "tu", note = "", merge = true } = {}) => {
  const before = findAgent(agentId);
  const saved = updateAgent(agentId, input);
  if (before && input.prompt !== undefined && saved.prompt !== before.prompt) {
    recordVersion(agentId, before.prompt ?? "", saved.prompt, { author, note: note || (author === "tu" ? "Editaste las instrucciones" : ""), merge });
  }
  return saved;
};

export const restoreVersion = (agentId, versionId) => {
  const version = listVersions(agentId).find((candidate) => candidate.id === versionId);
  if (!version) throw new Error("No existe esa versión");
  return updateAgentWithHistory(agentId, { prompt: version.prompt }, { note: `Restauraste la v${version.n}`, merge: false });
};

// ── Suggestions and comments ────────────────────────────────────────────────────────────────────

export const listSuggestions = ({ agentId, status } = {}) =>
  read(FILES.suggestions, []).filter((suggestion) => (!agentId || suggestion.agentId === agentId) && (!status || suggestion.status === status));

const saveSuggestion = (suggestion) => {
  const all = read(FILES.suggestions, []);
  const index = all.findIndex((candidate) => candidate.id === suggestion.id);
  if (index === -1) all.push(suggestion);
  else all[index] = suggestion;
  write(FILES.suggestions, all);
  return suggestion;
};

// Applies a suggestion to the agent: a memory fact gets approved (or added), an instruction replaces its fragment
// (or is appended when it brings no "before"), and that leaves a version.
const applySuggestion = (suggestion, { author = "tu" } = {}) => {
  const agent = findAgent(suggestion.agentId);
  if (!agent) throw new Error("Ese agente ya no existe");
  if (suggestion.type === "memory") {
    const memory = [...(agent.memory ?? [])];
    const fact = memory.find((candidate) => candidate.id === suggestion.factId || candidate.suggestionId === suggestion.id);
    // A pending fact you edited keeps your wording.
    if (fact) fact.status = "approved";
    else memory.push({ id: newId("f"), text: suggestion.after, source: "mentor", sessions: suggestion.sessionIds ?? [], at: Date.now(), status: "approved", suggestionId: suggestion.id });
    updateAgent(agent.id, { memory });
    return;
  }
  let prompt = agent.prompt ?? "";
  if (suggestion.before) {
    if (!prompt.includes(suggestion.before)) throw new Error("Las instrucciones cambiaron desde que se propuso: recházala o cámbiala a mano");
    prompt = prompt.replace(suggestion.before, () => suggestion.after);
  } else prompt = `${prompt.trimEnd()}\n\n${suggestion.after.trim()}`;
  updateAgentWithHistory(agent.id, { prompt }, { author, note: author === "mentor" ? "El Mentor aplicó una mejora" : "Aceptaste una mejora del Mentor", merge: false });
};

export const acceptSuggestion = (id, { author = "tu" } = {}) => {
  const suggestion = listSuggestions().find((candidate) => candidate.id === id);
  if (!suggestion) throw new Error("No existe esa sugerencia");
  if (suggestion.status !== "pending") throw new Error("Esa sugerencia ya se resolvió");
  applySuggestion(suggestion, { author });
  return saveSuggestion({ ...suggestion, status: "accepted", decidedAt: Date.now(), decidedBy: author });
};

// A rejected one stays saved, so the Mentor never proposes it again.
export const rejectSuggestion = (id) => {
  const suggestion = listSuggestions().find((candidate) => candidate.id === id);
  if (!suggestion) throw new Error("No existe esa sugerencia");
  if (suggestion.type === "memory") {
    const agent = findAgent(suggestion.agentId);
    const memory = agent?.memory ?? [];
    if (agent && memory.some((fact) => fact.suggestionId === suggestion.id && fact.status === "pending")) {
      updateAgent(agent.id, { memory: memory.filter((fact) => !(fact.suggestionId === suggestion.id && fact.status === "pending")) });
    }
  }
  return saveSuggestion({ ...suggestion, status: "rejected", decidedAt: Date.now() });
};

export const acceptAllSuggestions = (agentId) => {
  const accepted = [];
  const failed = [];
  for (const suggestion of listSuggestions({ agentId, status: "pending" })) {
    try {
      accepted.push(acceptSuggestion(suggestion.id));
    } catch (error) {
      failed.push({ id: suggestion.id, error: error.message });
    }
  }
  return { accepted: accepted.length, failed };
};

// A new pending suggestion; a memory one also shows up as a pending fact in the agent's memory table.
const proposeSuggestion = (input) => {
  const suggestion = saveSuggestion({ id: newId("s"), status: "pending", at: Date.now(), source: "mentor", before: "", quote: "", reason: "", sessionIds: [], sessions: [], ...input });
  if (suggestion.type === "memory") {
    const agent = findAgent(suggestion.agentId);
    if (agent) {
      const factId = newId("f");
      updateAgent(agent.id, { memory: [...(agent.memory ?? []), { id: factId, text: suggestion.after, source: "mentor", sessions: suggestion.sessionIds, at: Date.now(), status: "pending", suggestionId: suggestion.id }] });
      return saveSuggestion({ ...suggestion, factId });
    }
  }
  return suggestion;
};

export const listComments = ({ agentId } = {}) => read(FILES.comments, []).filter((comment) => !agentId || comment.agentId === agentId);
const saveComments = (all) => write(FILES.comments, all);

export const addComment = ({ agentId, text, anchor }) => {
  if (!findAgent(agentId)) throw new Error("No existe ese agente");
  const clean = String(text ?? "").trim().slice(0, 2000);
  if (!clean) throw new Error("El comentario está vacío");
  const comment = { id: newId("c"), agentId, author: "tu", text: clean, anchor: String(anchor ?? "").slice(0, 120), at: Date.now(), resolved: false };
  saveComments([...listComments(), comment]);
  return comment;
};

export const updateComment = (id, changes) => {
  const all = listComments();
  const comment = all.find((candidate) => candidate.id === id);
  if (!comment) throw new Error("No existe ese comentario");
  if (changes.resolved !== undefined) comment.resolved = Boolean(changes.resolved);
  if (changes.text !== undefined && comment.author === "tu") comment.text = String(changes.text).trim().slice(0, 2000) || comment.text;
  saveComments(all);
  return comment;
};

export const deleteComment = (id) => saveComments(listComments().filter((comment) => comment.id !== id));

// "Proponerlo ya": a Mentor comment waiting for more evidence becomes a suggestion now.
export const proposeFromComment = (id) => {
  const all = listComments();
  const comment = all.find((candidate) => candidate.id === id);
  if (!comment?.proposal) throw new Error("Ese comentario no trae una propuesta");
  const suggestion = proposeSuggestion({ agentId: comment.agentId, ...comment.proposal });
  comment.resolved = true;
  saveComments(all);
  return suggestion;
};

// "Ignorar": resolved, and its proposal saved as rejected so it doesn't come back.
export const ignoreComment = (id) => {
  const all = listComments();
  const comment = all.find((candidate) => candidate.id === id);
  if (!comment) throw new Error("No existe ese comentario");
  comment.resolved = true;
  saveComments(all);
  if (comment.proposal) saveSuggestion({ id: newId("s"), agentId: comment.agentId, ...comment.proposal, status: "rejected", at: comment.at, decidedAt: Date.now(), source: "mentor" });
  return comment;
};

// ── Skills and usage ────────────────────────────────────────────────────────────────────────────

const frontmatterValue = (frontmatter, key) => {
  const lines = frontmatter.split("\n");
  const index = lines.findIndex((line) => line.startsWith(`${key}:`));
  if (index === -1) return "";
  let value = lines[index].slice(key.length + 1).trim();
  if (!value || /^[>|][-+]?$/.test(value)) {
    const block = [];
    for (const line of lines.slice(index + 1)) {
      if (!/^\s+\S/.test(line)) break;
      block.push(line.trim());
    }
    value = block.join(" ");
  }
  return value.replace(/^["']|["']$/g, "").trim();
};

export const listSkills = () => {
  if (!existsSync(SKILLS_DIRECTORY)) return [];
  return readdirSync(SKILLS_DIRECTORY)
    .map((folder) => {
      const file = join(SKILLS_DIRECTORY, folder, "SKILL.md");
      try {
        const frontmatter = /^---\n([\s\S]*?)\n---/.exec(readFileSync(file, "utf8"))?.[1] ?? "";
        return { name: frontmatterValue(frontmatter, "name") || folder, folder, description: clip(frontmatterValue(frontmatter, "description"), 240), path: `~/.claude/skills/${folder}/SKILL.md` };
      } catch {
        return null;
      }
    })
    .filter(Boolean)
    .sort((first, second) => first.name.localeCompare(second.name));
};

// Reads a file from a byte offset, line by line (only complete lines), and returns where the last one ended.
const forEachLine = async (file, start, onLine) => {
  const handle = await open(file, "r");
  try {
    const { size } = await handle.stat();
    let position = start > size ? 0 : start;
    let rest = Buffer.alloc(0);
    let restStart = position;
    while (position < size) {
      const buffer = Buffer.alloc(Math.min(READ_CHUNK, size - position));
      const { bytesRead } = await handle.read(buffer, 0, buffer.length, position);
      if (!bytesRead) break;
      position += bytesRead;
      let data = rest.length ? Buffer.concat([rest, buffer.subarray(0, bytesRead)]) : buffer.subarray(0, bytesRead);
      let lineStart = 0;
      for (let newline = data.indexOf(10); newline !== -1; newline = data.indexOf(10, lineStart)) {
        if (onLine(data.subarray(lineStart, newline), restStart + lineStart) === false) return { end: restStart + newline + 1, size, stopped: true };
        lineStart = newline + 1;
      }
      rest = Buffer.from(data.subarray(lineStart));
      restStart += lineStart;
    }
    return { end: restStart, size };
  } finally {
    await handle.close();
  }
};

const mentorProjectFolder = MENTOR_CWD.replace(/[^a-zA-Z0-9]/g, "-");
const sessionFiles = () => {
  if (!existsSync(PROJECTS_DIRECTORY)) return [];
  const files = [];
  for (const folder of readdirSync(PROJECTS_DIRECTORY)) {
    if (folder === mentorProjectFolder) continue;
    let names = [];
    try {
      names = readdirSync(join(PROJECTS_DIRECTORY, folder));
    } catch {
      continue;
    }
    for (const name of names) {
      if (!name.endsWith(".jsonl")) continue;
      const path = join(PROJECTS_DIRECTORY, folder, name);
      try {
        const stats = statSync(path);
        if (stats.isFile()) files.push({ path, folder, sessionId: name.slice(0, -6), size: stats.size, mtimeMs: stats.mtimeMs });
      } catch {}
    }
  }
  return files;
};

const parseLine = (buffer) => {
  try {
    return JSON.parse(buffer.toString("utf8"));
  } catch {
    return null;
  }
};
const agentCallsIn = (entry) =>
  entry?.type === "assistant" && Array.isArray(entry.message?.content)
    ? entry.message.content.filter((block) => block?.type === "tool_use" && ["Agent", "Task"].includes(block.name) && typeof block.input?.subagent_type === "string")
    : [];

// Calls per agent in the last 7 days, counted incrementally (each file is read once, then only what got appended).
const usageIndex = { files: new Map(), builtAt: 0, building: null };
const refreshUsage = async () => {
  const since = Date.now() - 7 * DAY_MS;
  const seen = new Set();
  for (const file of sessionFiles()) {
    if (file.mtimeMs < since) continue;
    seen.add(file.path);
    let known = usageIndex.files.get(file.path);
    if (known && known.size === file.size) continue;
    if (!known || file.size < known.offset) known = { offset: 0, calls: [] };
    const { end } = await forEachLine(file.path, known.offset, (line) => {
      if (!line.includes('"subagent_type"') || !line.includes('"tool_use"')) return;
      const entry = parseLine(line);
      for (const block of agentCallsIn(entry)) known.calls.push({ agentId: block.input.subagent_type, at: Date.parse(entry.timestamp) || file.mtimeMs });
    }).catch(() => ({ end: known.offset }));
    usageIndex.files.set(file.path, { ...known, offset: end, size: file.size });
  }
  for (const path of usageIndex.files.keys()) if (!seen.has(path)) usageIndex.files.delete(path);
  usageIndex.builtAt = Date.now();
};
export const agentUsage = async () => {
  if (!usageIndex.building && Date.now() - usageIndex.builtAt > 5 * 60_000) {
    usageIndex.building = refreshUsage().catch(() => {}).finally(() => (usageIndex.building = null));
  }
  if (!usageIndex.builtAt) return { ready: false, agents: {} };
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const agents = {};
  for (const { calls } of usageIndex.files.values()) {
    for (const call of calls) {
      const day = 6 - Math.floor((today.getTime() - new Date(call.at).setHours(0, 0, 0, 0)) / DAY_MS);
      if (day < 0 || day > 6) continue;
      const entry = (agents[call.agentId] ??= { total: 0, days: [0, 0, 0, 0, 0, 0, 0] });
      entry.total++;
      entry.days[day]++;
    }
  }
  return { ready: true, builtAt: usageIndex.builtAt, agents };
};

// ── The Mentor ──────────────────────────────────────────────────────────────────────────────────

const runtime = { running: null, sessionEndTimer: null };

const cleanConfig = (input, base = DEFAULT_MENTOR_CONFIG) => {
  const config = { ...DEFAULT_MENTOR_CONFIG, ...base };
  if (input.enabled !== undefined) config.enabled = input.enabled === true;
  if (input.suggestOnFinish !== undefined) config.suggestOnFinish = input.suggestOnFinish === true;
  if (input.schedule !== undefined) config.schedule = SCHEDULES.has(input.schedule) ? input.schedule : "manual";
  if (input.mode !== undefined) config.mode = MODES.has(input.mode) ? input.mode : "ask";
  if (input.watch !== undefined) config.watch = Array.isArray(input.watch) ? input.watch.map(String).filter((id) => /^[\w-]{1,80}$/.test(id)).slice(0, 200) : "all";
  if (input.maxSessions !== undefined) config.maxSessions = Math.max(1, Math.min(50, Math.round(Number(input.maxSessions) || DEFAULT_MENTOR_CONFIG.maxSessions)));
  if (input.timeoutSec !== undefined) config.timeoutSec = Math.max(30, Math.min(900, Math.round(Number(input.timeoutSec) || DEFAULT_MENTOR_CONFIG.timeoutSec)));
  return config;
};

export const MENTOR_RULES = [
  "Eres el Mentor de Lens Workspaces. Revisas cómo trabajaron unos subagentes y qué dijo el usuario después de cada resultado, para proponer mejoras a sus instrucciones o a su memoria.",
  "Reglas:",
  "- Propón algo solo si el usuario corrige, se queja o pide otra cosa después del resultado del agente. Si quedó conforme, nada.",
  '- "instructions" es un cambio en cómo trabaja el agente siempre (una regla, un formato, un tono). "memory" es un hecho concreto del usuario o de sus proyectos (rutas, nombres, preferencias puntuales).',
  '- En "instructions", "before" es un fragmento EXACTO y corto copiado de las instrucciones actuales que se reemplaza, o "" si es una frase nueva que va al final; "after" es el texto nuevo de ese fragmento.',
  '- En "memory", "before" es "" y "after" es el hecho en una línea.',
  '- "sessionIds": todas las sesiones (los ids de 8 caracteres que te paso) donde se ve esa misma corrección. "quote": una cita textual y corta del usuario que lo prueba.',
  "- No repitas lo que ya dicen las instrucciones o la memoria, ni nada de la lista de rechazadas o pendientes.",
  "- Español neutro con tú. Máximo 3 propuestas por agente.",
  'Responde SOLO con JSON: {"items":[{"agentId":"...","type":"instructions","before":"","after":"","quote":"","sessionIds":["..."],"reason":"una línea"}]}. Si no hay nada, {"items":[]}.',
].join("\n");

export const mentorState = () => {
  const stored = read(FILES.mentor, {});
  const config = cleanConfig({}, stored.config ?? {});
  const pending = {};
  for (const suggestion of listSuggestions({ status: "pending" })) pending[suggestion.agentId] = (pending[suggestion.agentId] ?? 0) + 1;
  const waiting = listComments().filter((comment) => comment.author === "mentor" && !comment.resolved).length;
  return { config, lastReport: stored.lastReport ?? null, lastNightly: stored.lastNightly ?? null, running: runtime.running, pending, waiting, rules: MENTOR_RULES };
};

export const updateMentorConfig = (changes) => {
  const stored = read(FILES.mentor, {});
  write(FILES.mentor, { ...stored, config: cleanConfig(changes ?? {}, stored.config ?? {}) });
  return mentorState();
};

const realUserText = (entry) => {
  if (entry?.type !== "user" || entry.isMeta || entry.isSidechain) return "";
  const content = entry.message?.content;
  const text = typeof content === "string" ? content : Array.isArray(content) ? content.filter((block) => block?.type === "text").map((block) => block.text).join("\n") : "";
  const trimmed = text.split(/\n\s*Agentes para este pedido:/)[0].trim();
  if (!trimmed || trimmed.startsWith("<") || trimmed.startsWith("[Request interrupted") || trimmed.startsWith("Caveat:")) return "";
  return trimmed;
};
// Without the frame Claude Code wraps a subagent's report in.
const toolResultText = (block) => {
  const content = block?.content;
  const text = typeof content === "string" ? content : Array.isArray(content) ? content.filter((part) => part?.type === "text").map((part) => part.text).join("\n") : "";
  return text.replace(/^\[Subagent hand-back\][\s\S]*?The report follows:\s*/, "").replace(/\n*agentId: [\s\S]*$/, "");
};

// One transcript, from a byte offset: the calls to watched agents, their result and what the user said next.
const scanSession = async (file, start, watched) => {
  const calls = [];
  const waiting = new Map();
  const { end } = await forEachLine(file.path, start, (line, offset) => {
    if (line.includes('"subagent_type"') && line.includes('"tool_use"')) {
      const entry = parseLine(line);
      for (const block of agentCallsIn(entry)) {
        if (!watched.has(block.input.subagent_type)) continue;
        const call = { toolUseId: block.id, agentId: block.input.subagent_type, prompt: clip(block.input.prompt, PROMPT_CHARS), description: clip(block.input.description, 120), at: entry.timestamp ?? null, cwd: entry.cwd ?? "", offset, result: null, launched: false, followups: [] };
        calls.push(call);
        waiting.set(block.id, call);
      }
      return;
    }
    for (const [toolUseId, call] of waiting) {
      if (!line.includes(toolUseId)) continue;
      const entry = parseLine(line);
      const block = Array.isArray(entry?.message?.content) ? entry.message.content.find((part) => part?.type === "tool_result" && part.tool_use_id === toolUseId) : null;
      if (block) {
        const text = toolResultText(block);
        // A background agent answers "launched" at once; its real result arrives later as a task notification.
        if (/Async agent launched/i.test(text)) call.launched = true;
        else {
          call.result = clip(text, RESULT_CHARS);
          waiting.delete(toolUseId);
        }
      } else {
        // The notification shows up as a queued command (top-level "content" or attachment.prompt) or a user message.
        const marker = `<tool-use-id>${toolUseId}</tool-use-id>`;
        const raw = [entry?.content, entry?.attachment?.prompt, typeof entry?.message?.content === "string" ? entry.message.content : toolResultText({ content: entry?.message?.content })].find((value) => typeof value === "string" && value.includes(marker)) ?? "";
        if (raw) {
          call.result = clip(/<result>([\s\S]*?)<\/result>/.exec(raw)?.[1] ?? raw, RESULT_CHARS);
          waiting.delete(toolUseId);
        }
      }
      return;
    }
    if (!line.includes('"type":"user"')) return;
    const open = calls.filter((call) => (call.result !== null || call.launched) && call.followups.length < FOLLOWUPS);
    if (!open.length) return;
    const text = realUserText(parseLine(line));
    if (text) for (const call of open) call.followups.push(clip(text, FOLLOWUP_CHARS));
  });
  return { calls, end };
};

// Walks the transcripts changed since the cursor (oldest first) until it has enough sessions with material.
const collectMaterial = async ({ watched, maxSessions }) => {
  const cursor = read(FILES.cursor, null) ?? { since: Date.now() - FIRST_RUN_LOOKBACK_MS, files: {} };
  const next = { since: cursor.since, files: { ...cursor.files } };
  const candidates = sessionFiles()
    .filter((file) => {
      const known = cursor.files[file.path];
      return known ? file.size !== known.size || file.mtimeMs > known.mtime : file.mtimeMs >= cursor.since;
    })
    .sort((first, second) => first.mtimeMs - second.mtimeMs);
  const sessions = [];
  let filesScanned = 0;
  for (const file of candidates) {
    const known = cursor.files[file.path];
    const start = known && file.size >= known.offset ? known.offset : 0;
    const { calls, end } = await scanSession(file, start, watched).catch(() => ({ calls: [], end: start }));
    filesScanned++;
    // A live session (written in the last minutes) with an answer still waiting for your reaction is read again
    // from that call next time, so the follow-ups aren't lost.
    const unanswered = Date.now() - file.mtimeMs < RECENT_FILE_MS ? calls.find((call) => call.followups.length === 0) : null;
    next.files[file.path] = { offset: unanswered ? unanswered.offset : end, size: unanswered ? -1 : file.size, mtime: file.mtimeMs };
    const useful = calls.filter((call) => call.result !== null || call.launched);
    if (useful.length) {
      sessions.push({ sessionId: file.sessionId, short: file.sessionId.slice(0, 8), project: basename(useful[0].cwd || file.folder), at: useful.at(-1).at, calls: useful.slice(-CALLS_PER_SESSION) });
      if (sessions.length >= maxSessions) break;
    }
  }
  return { sessions, next, filesScanned, pendingFiles: candidates.length - filesScanned };
};

const buildPrompt = (sessions, watched) => {
  const agents = listAgents().filter((agent) => watched.has(agent.id));
  const sections = [];
  for (const agent of agents) {
    const own = sessions.flatMap((session) => session.calls.filter((call) => call.agentId === agent.id).map((call) => ({ session, call })));
    if (!own.length) continue;
    const known = listSuggestions({ agentId: agent.id }).filter((suggestion) => suggestion.status !== "accepted");
    const waiting = listComments({ agentId: agent.id }).filter((comment) => comment.author === "mentor" && !comment.resolved && comment.proposal);
    const lines = [`## Agente ${agent.id} (${agent.name})`, "Instrucciones actuales:", agent.prompt || "(vacías)"];
    const memory = (agent.memory ?? []).filter((fact) => fact.status === "approved");
    if (memory.length) lines.push("Memoria aprobada:", ...memory.map((fact) => `- ${fact.text}`));
    if (known.length || waiting.length) lines.push("Ya rechazado o pendiente (no lo repitas):", ...known.map((suggestion) => `- [${suggestion.status}] ${suggestion.after}`), ...waiting.map((comment) => `- [en espera] ${comment.proposal.after}`));
    for (const [index, { session, call }] of own.entries()) {
      lines.push(`### Sesión ${session.short} · ${session.project} · ${String(call.at ?? "").slice(0, 10)} · llamada ${index + 1}`);
      lines.push(`Pedido al agente: ${call.prompt}`);
      lines.push(`Resultado (recortado): ${call.result ?? "(corrió en segundo plano; no hay resultado en la sesión)"}`);
      lines.push(call.followups.length ? `Lo que dijo el usuario después:\n${call.followups.map((text, position) => `${position + 1}. ${text}`).join("\n")}` : "El usuario no dijo nada después.");
    }
    sections.push(lines.join("\n"));
  }
  // Over budget, every agent keeps its share instead of the last ones falling off.
  const share = Math.floor(MATERIAL_MAX_CHARS / Math.max(1, sections.length));
  const material = sections.map((section) => (section.length > share ? `${section.slice(0, share)}\n…(recortado)` : section)).join("\n\n");
  return `${MENTOR_RULES}\n\n${material}`;
};

const askClaude = async (prompt, timeoutSec) => {
  mkdirSync(MENTOR_CWD, { recursive: true });
  const abortController = new AbortController();
  const timer = setTimeout(() => abortController.abort(), timeoutSec * 1000);
  let text = "";
  try {
    for await (const message of query({
      prompt,
      options: { cwd: MENTOR_CWD, maxTurns: 1, tools: [], allowedTools: [], settingSources: [], persistSession: false, abortController, env: { ...process.env, LENS_WORKSPACES: "1", ...profileEnv() } },
    })) {
      if (message.type === "result") {
        if (message.subtype !== "success") throw new Error(`Claude terminó con ${message.subtype}`);
        text = message.result ?? "";
      }
    }
  } catch (error) {
    throw new Error(abortController.signal.aborted ? `Se pasó del tiempo límite (${timeoutSec} s)` : error.message);
  } finally {
    clearTimeout(timer);
  }
  const parsed = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
  return Array.isArray(parsed.items) ? parsed.items : [];
};

// What Claude proposed, filtered: real agent and sessions, nothing already there, rejected or pending. Two or more
// sessions make a suggestion; one makes a comment that waits (and a later session can confirm it).
const processItems = (items, sessions, watched, mode, report) => {
  const byShort = new Map(sessions.map((session) => [session.short, session]));
  for (const item of items) {
    const agent = findAgent(String(item?.agentId ?? ""));
    const type = item?.type === "memory" ? "memory" : item?.type === "instructions" ? "instructions" : null;
    const after = String(item?.after ?? "").trim().slice(0, 1200);
    if (!agent || !watched.has(agent.id) || !type || !after) continue;
    const sessionList = [...new Set((Array.isArray(item.sessionIds) ? item.sessionIds : []).map((id) => String(id).slice(0, 8)))].map((short) => byShort.get(short)).filter(Boolean);
    if (!sessionList.length) continue;
    const isKnown =
      sameIdea(agent.prompt, after) ||
      (agent.memory ?? []).some((fact) => sameIdea(fact.text, after)) ||
      listSuggestions({ agentId: agent.id }).some((suggestion) => sameIdea(suggestion.after, after));
    if (isKnown) {
      report.skipped++;
      continue;
    }
    let before = type === "instructions" ? String(item.before ?? "").trim() : "";
    if (before && !(agent.prompt ?? "").includes(before)) before = "";
    const evidence = sessionList.map((session) => ({ id: session.sessionId, project: session.project, at: session.at }));
    const proposal = { type, before, after, quote: String(item.quote ?? "").trim().slice(0, 400), reason: String(item.reason ?? "").trim().slice(0, 300), sessionIds: evidence.map((session) => session.id), sessions: evidence };
    const perAgent = (report.perAgent[agent.id] ??= { sessions: 0, calls: 0, suggestions: 0, comments: 0 });
    // A waiting comment with the same idea adds this evidence; with two sessions it becomes a suggestion.
    const comments = listComments();
    const waiting = comments.find((comment) => comment.agentId === agent.id && comment.author === "mentor" && !comment.resolved && comment.proposal?.type === type && sameIdea(comment.proposal.after, after));
    if (waiting) {
      const merged = [...waiting.proposal.sessions, ...evidence].filter((session, index, list) => list.findIndex((other) => other.id === session.id) === index);
      waiting.proposal = { ...waiting.proposal, sessions: merged, sessionIds: merged.map((session) => session.id) };
      if (merged.length >= 2) waiting.resolved = true;
      saveComments(comments);
      if (merged.length < 2) continue;
      proposal.sessions = merged;
      proposal.sessionIds = merged.map((session) => session.id);
    }
    if (proposal.sessionIds.length < 2) {
      saveComments([...listComments(), { id: newId("c"), agentId: agent.id, author: "mentor", text: `${proposal.reason || after} Aún no lo propongo: lo vi en una sola sesión y necesito otra para confirmarlo.`, anchor: type === "memory" ? "Memoria" : "Instrucciones", at: Date.now(), resolved: false, proposal }]);
      report.comments++;
      perAgent.comments++;
      continue;
    }
    const suggestion = proposeSuggestion({ agentId: agent.id, ...proposal });
    report.suggestions++;
    perAgent.suggestions++;
    if (mode === "auto" || (mode === "memory" && type === "memory")) {
      try {
        acceptSuggestion(suggestion.id, { author: "mentor" });
        report.applied++;
      } catch {}
    }
  }
};

const saveReport = (report, extra = {}) => {
  const stored = read(FILES.mentor, {});
  write(FILES.mentor, { ...stored, ...extra, lastReport: report });
};

// trigger: "manual" | "session-end" | "nightly". dryRun only gathers the material (no Claude, cursor untouched).
export const runMentor = async ({ trigger = "manual", dryRun = false } = {}) => {
  const { config } = mentorState();
  if (!dryRun && !config.enabled) return { skipped: "disabled" };
  if (runtime.running) throw new Error("El Mentor ya está corriendo");
  runtime.running = { trigger, dryRun, startedAt: Date.now() };
  const startedAt = Date.now();
  try {
    const agents = listAgents();
    const watched = new Set(config.watch === "all" ? agents.map((agent) => agent.id) : config.watch.filter((id) => agents.some((agent) => agent.id === id)));
    const material = await collectMaterial({ watched, maxSessions: config.maxSessions });
    const calls = material.sessions.reduce((total, session) => total + session.calls.length, 0);
    const prompt = material.sessions.length ? buildPrompt(material.sessions, watched) : "";
    if (dryRun) {
      return {
        dryRun: true,
        filesScanned: material.filesScanned,
        pendingFiles: material.pendingFiles,
        sessions: material.sessions.map((session) => ({ id: session.sessionId, project: session.project, at: session.at, calls: session.calls.map((call) => ({ agentId: call.agentId, description: call.description, followups: call.followups.length, hasResult: call.result !== null })) })),
        calls,
        promptChars: prompt.length,
        prompt: prompt.slice(0, 6000),
      };
    }
    const report = { at: Date.now(), trigger, filesScanned: material.filesScanned, pendingFiles: material.pendingFiles, sessionsRead: material.sessions.length, calls, suggestions: 0, comments: 0, applied: 0, skipped: 0, perAgent: {}, error: null };
    for (const session of material.sessions) {
      for (const agentId of new Set(session.calls.map((call) => call.agentId))) {
        const perAgent = (report.perAgent[agentId] ??= { sessions: 0, calls: 0, suggestions: 0, comments: 0 });
        perAgent.sessions++;
        perAgent.calls += session.calls.filter((call) => call.agentId === agentId).length;
      }
    }
    if (prompt) {
      try {
        processItems(await askClaude(prompt, config.timeoutSec), material.sessions, watched, config.mode, report);
      } catch (error) {
        // The cursor stays where it was, so the same sessions are read again next time.
        report.error = error.message;
        report.durationMs = Date.now() - startedAt;
        saveReport(report);
        return report;
      }
    }
    write(FILES.cursor, material.next);
    report.durationMs = Date.now() - startedAt;
    saveReport(report);
    return report;
  } finally {
    runtime.running = null;
  }
};

// "Al terminar una sesión": once the runs go quiet for a moment (several ending together trigger one analysis).
export const mentorOnRunEnd = () => {
  const { config } = mentorState();
  if (!config.enabled || config.schedule !== "session-end") return;
  clearTimeout(runtime.sessionEndTimer);
  runtime.sessionEndTimer = setTimeout(() => {
    void runMentor({ trigger: "session-end" }).catch((error) => console.error(`[mentor] ${error.message}`));
  }, SESSION_END_DELAY_MS);
  runtime.sessionEndTimer.unref?.();
};

// "Cada noche": at 3:00 local, once a day.
export const startMentorScheduler = () => {
  const timer = setInterval(() => {
    const { config, lastNightly } = mentorState();
    const now = new Date();
    const today = now.toDateString();
    if (!config.enabled || config.schedule !== "nightly" || now.getHours() !== 3 || lastNightly === today || runtime.running) return;
    saveReport(read(FILES.mentor, {}).lastReport ?? null, { lastNightly: today });
    void runMentor({ trigger: "nightly" }).catch((error) => console.error(`[mentor] ${error.message}`));
  }, 60_000);
  timer.unref?.();
};

// ── "¿Mandarlos al Mentor a entrenar?" ─────────────────────────────────────────────────────────
// When a run that delegated to agents finishes (and "Sugerir entrenamiento al terminar" is on), it gets an offer,
// once per run: you train those agents with that session alone — a manual action, so it runs even with the
// Mentor off for the automatic analyses — or say "Ahora no". Either answer closes the offer for good.
const OFFERS_KEPT = 100;
const OFFER_TTL_MS = DAY_MS;
const jobs = new Map();

export const offerTraining = ({ runId, sessionId, workspaceId, agentIds }) => {
  const stored = read(FILES.mentor, {});
  if (!cleanConfig({}, stored.config ?? {}).suggestOnFinish || !runId || !sessionId) return null;
  const known = new Set(listAgents().map((agent) => agent.id));
  const agents = [...new Set(agentIds ?? [])].filter((id) => known.has(id));
  const offers = stored.offers ?? [];
  if (!agents.length || offers.some((offer) => offer.runId === runId)) return null;
  const offer = { runId, sessionId, workspaceId: workspaceId ?? null, agentIds: agents, at: Date.now(), status: "pending" };
  write(FILES.mentor, { ...stored, offers: [...offers, offer].slice(-OFFERS_KEPT) });
  return offer;
};

export const listOffers = () => {
  const stored = read(FILES.mentor, {});
  if (!cleanConfig({}, stored.config ?? {}).suggestOnFinish) return [];
  return (stored.offers ?? []).filter((offer) => offer.status === "pending" && Date.now() - offer.at < OFFER_TTL_MS);
};

export const answerOffer = (runId, status) => {
  const stored = read(FILES.mentor, {});
  const offers = stored.offers ?? [];
  const offer = offers.find((candidate) => candidate.runId === runId);
  if (!offer) return null;
  offer.status = status;
  offer.answeredAt = Date.now();
  write(FILES.mentor, { ...stored, offers });
  return offer;
};

export const trainingJob = (id) => jobs.get(id) ?? null;

// Trains the chosen agents with one session: reads that transcript from the start (the cursor isn't touched),
// asks Claude like a normal analysis and files the result the same way (two sessions for a suggestion, so a
// first sighting waits as a comment unless it confirms one already waiting). dryRun stops before Claude.
export const trainAgents = ({ sessionId, agentIds, runId = null, dryRun = false, onDone = () => {} }) => {
  if (runtime.running) throw new Error("El Mentor ya está corriendo");
  const known = new Set(listAgents().map((agent) => agent.id));
  const watched = new Set((Array.isArray(agentIds) ? agentIds : []).map(String).filter((id) => known.has(id)));
  if (!watched.size) throw new Error("Elige al menos un agente");
  const file = sessionFiles().find((candidate) => candidate.sessionId === String(sessionId ?? ""));
  if (!file) throw new Error("No encontré la transcripción de esa sesión");
  if (runId && !dryRun) answerOffer(runId, "trained");
  const job = { id: newId("j"), sessionId: file.sessionId, runId, agentIds: [...watched], dryRun, state: "running", startedAt: Date.now(), report: null, error: null };
  jobs.set(job.id, job);
  runtime.running = { trigger: "training", dryRun, startedAt: job.startedAt };
  void (async () => {
    const report = { at: Date.now(), trigger: "training", filesScanned: 1, sessionsRead: 0, calls: 0, suggestions: 0, comments: 0, applied: 0, skipped: 0, perAgent: {}, error: null };
    try {
      const { calls } = await scanSession(file, 0, watched);
      const useful = calls.filter((call) => call.result !== null || call.launched);
      const { config } = mentorState();
      if (useful.length) {
        const session = { sessionId: file.sessionId, short: file.sessionId.slice(0, 8), project: basename(useful[0].cwd || file.folder), at: useful.at(-1).at, calls: useful.slice(-CALLS_PER_SESSION * 2) };
        report.sessionsRead = 1;
        report.calls = session.calls.length;
        for (const agentId of new Set(session.calls.map((call) => call.agentId))) report.perAgent[agentId] = { sessions: 1, calls: session.calls.filter((call) => call.agentId === agentId).length, suggestions: 0, comments: 0 };
        const prompt = buildPrompt([session], watched);
        if (dryRun) report.promptChars = prompt.length;
        else processItems(await askClaude(prompt, config.timeoutSec), [session], watched, config.mode, report);
      }
      for (const agentId of watched) report.perAgent[agentId] ??= { sessions: 0, calls: 0, suggestions: 0, comments: 0 };
      Object.assign(job, { state: "done", report: { ...report, durationMs: Date.now() - job.startedAt } });
    } catch (error) {
      Object.assign(job, { state: "error", error: error.message, report: { ...report, error: error.message, durationMs: Date.now() - job.startedAt } });
    } finally {
      runtime.running = null;
      job.endedAt = Date.now();
      if (!dryRun) saveReport(job.report, { lastTraining: job.report });
      onDone(job);
    }
  })();
  return job;
};
