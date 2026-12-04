import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { readLearning } from "./bot-memory.mjs";
import { listBots } from "./bots.mjs";

// Equipos de bots: un equipo (ligado a un workspace) tiene categorías que crea el dueño, y en cada una pone bots que
// ya existen. Una tarea se lanza a una o varias categorías: cada bot de ellas corre en su propio workspace, en
// paralelo, con la carpeta del equipo a mano. Al terminar anota lo que aprendió en su MEMORY.md, y eso (más las tareas
// que cerró) le da experiencia y nivel.
//
// Si el equipo tiene una categoría de dirección (lead), la tarea no va a todos a la vez: el director la lee, arma un
// plan por fases (qué hace cada categoría y en qué orden), las fases corren una tras otra (los bots de una misma
// fase, en paralelo) y al final el director revisa lo que quedó y cierra.

const CONFIG_DIR = join(homedir(), ".config", "react-scan-lens");
const TEAMS_FILE = join(CONFIG_DIR, "bot-equipos.json");
const TASKS_FILE = join(CONFIG_DIR, "bot-equipo-tareas.json");
const TASKS_KEPT = 60;
const RESULT_MAX = 2000;

const readList = (file) => {
  try {
    const list = JSON.parse(readFileSync(file, "utf8"));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};
const writeList = (file, list) => {
  mkdirSync(CONFIG_DIR, { recursive: true });
  writeFileSync(file, `${JSON.stringify(list, null, 2)}\n`);
};

const slugOf = (name) =>
  name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "equipo";
const freeId = (base, taken) => {
  let id = base;
  for (let index = 2; taken.includes(id); index += 1) id = `${base}-${index}`;
  return id;
};

export const listTeams = () => readList(TEAMS_FILE);
export const listTeamTasks = () => readList(TASKS_FILE);

// Categorías limpias: nombre, id estable y solo bots que existen, sin repetir dentro de la misma.
const cleanCategories = (raw, bots = listBots()) => {
  const categories = [];
  for (const entry of Array.isArray(raw) ? raw.slice(0, 20) : []) {
    const name = String(entry?.name ?? "").trim().slice(0, 40);
    if (!name) continue;
    const id = entry?.id && /^[a-z0-9-]{1,48}$/.test(entry.id) ? entry.id : freeId(slugOf(name), categories.map((category) => category.id));
    const members = [...new Set(Array.isArray(entry?.bots) ? entry.bots.map(String) : [])].filter((botId) => bots.some((bot) => bot.id === botId));
    categories.push({ id, name, bots: members, ...(entry?.lead ? { lead: true } : {}) });
  }
  return categories;
};

// body: { name, workspaceId, categories? }
export const createTeam = (body) => {
  const name = String(body.name ?? "").trim().slice(0, 60);
  if (!name) return { error: "Ponle nombre al equipo" };
  const teams = listTeams();
  const team = {
    id: freeId(slugOf(name), teams.map((entry) => entry.id)),
    name,
    workspaceId: body.workspaceId ? String(body.workspaceId) : null,
    categories: cleanCategories(body.categories ?? [{ name: "Diseño" }]),
    createdAt: new Date().toISOString(),
  };
  writeList(TEAMS_FILE, [...teams, team]);
  return { team };
};

export const updateTeam = (id, body) => {
  const teams = listTeams();
  const index = teams.findIndex((team) => team.id === id);
  if (index === -1) return null;
  const changes = {};
  if (typeof body.name === "string" && body.name.trim()) changes.name = body.name.trim().slice(0, 60);
  if ("workspaceId" in body) changes.workspaceId = body.workspaceId ? String(body.workspaceId) : null;
  if (Array.isArray(body.categories)) changes.categories = cleanCategories(body.categories);
  teams[index] = { ...teams[index], ...changes };
  writeList(TEAMS_FILE, teams);
  return teams[index];
};

export const removeTeam = (id) => {
  const teams = listTeams();
  const team = teams.find((entry) => entry.id === id);
  if (!team) return null;
  writeList(TEAMS_FILE, teams.filter((entry) => entry.id !== id));
  writeList(TASKS_FILE, listTeamTasks().filter((task) => task.teamId !== id));
  return team;
};

// Los bots que corren una tarea: los de las categorías elegidas, cada uno una sola vez (con la primera categoría en
// que aparece).
export const taskMembers = (team, categoryIds) => {
  const seen = new Set();
  const members = [];
  for (const category of team.categories.filter((entry) => categoryIds.includes(entry.id) && !entry.lead)) {
    for (const botId of category.bots) {
      if (seen.has(botId)) continue;
      seen.add(botId);
      members.push({ botId, categoryId: category.id });
    }
  }
  return members;
};

export const teamTaskPrompt = ({ team, category, bot, others, text, projectPath }) =>
  [
    `Tarea del equipo «${team.name}», categoría «${category.name}». Trabajan en paralelo contigo: ${others.length ? others.join(", ") : "nadie más"}. Haz tu parte según lo que sabes hacer como ${bot.name}; no hagas la de los demás.`,
    projectPath ? `El proyecto está en ${projectPath}: léelo y trabaja ahí.` : "",
    "",
    "## La tarea",
    "",
    text,
    "",
    "## Al terminar",
    "",
    "- Cierra con un resumen corto (3 a 6 líneas) que empiece con «Resultado:»: qué hiciste, qué archivos tocaste y qué queda para otro.",
    "- Anota en tu MEMORY.md lo que aprendiste en esta tarea que te sirva la próxima vez en este proyecto (una línea por dato, sin repetir lo que ya está). Así subes de nivel.",
  ]
    .filter((line, index, lines) => line || lines[index - 1])
    .join("\n");

export const saveTeamTask = (task) => {
  writeList(TASKS_FILE, [task, ...listTeamTasks().filter((entry) => entry.id !== task.id)].slice(0, TASKS_KEPT));
  return task;
};

export const newTeamTask = ({ team, text, categoryIds }) => ({ id: randomUUID(), teamId: team.id, text, categoryIds, createdAt: Date.now(), runs: [] });

// Al terminar la corrida de un bot de una tarea: su estado final y lo que dijo al cerrar.
export const finishTeamRun = (runId, { state, result, sessionId }) => {
  const tasks = listTeamTasks();
  const task = tasks.find((entry) => entry.runs.some((run) => run.runId === runId));
  if (!task) return null;
  task.runs = task.runs.map((run) => (run.runId === runId ? { ...run, state, sessionId: sessionId ?? run.sessionId, endedAt: Date.now(), result: String(result ?? "").trim().slice(0, RESULT_MAX) } : run));
  writeList(TASKS_FILE, tasks);
  return { task, run: task.runs.find((run) => run.runId === runId), fullText: String(result ?? "") };
};

// Lo que lleva aprendido cada bot (líneas que sumó a su memoria y archivos de memory/) y las tareas de equipo que
// cerró. 10 de experiencia por dato aprendido, 20 por tarea terminada. Nivel n desde 40·n·(n−1).
const XP_PER_FACT = 10;
const XP_PER_TASK = 20;
const xpForLevel = (level) => 40 * level * (level - 1);
const levelOf = (xp) => Math.max(1, Math.floor((1 + Math.sqrt(1 + xp / 10)) / 2));

export const botLevels = () => {
  const tasks = listTeamTasks();
  const levels = {};
  for (const bot of listBots()) {
    const learning = bot.folder && existsSync(bot.folder) ? readLearning(bot, 5000) : [];
    const learned = learning.reduce((total, entry) => total + (entry.added?.length ?? 0) + (entry.files?.length ?? 0), 0);
    const done = tasks.reduce((total, task) => total + task.runs.filter((run) => run.botId === bot.id && run.state === "finished").length, 0);
    const xp = learned * XP_PER_FACT + done * XP_PER_TASK;
    const level = levelOf(xp);
    levels[bot.id] = { xp, level, from: xpForLevel(level), to: xpForLevel(level + 1), learned, tasks: done, lastLearned: learning[0]?.added?.slice(0, 3) ?? [] };
  }
  return levels;
};

// ── Dirección ──

export const leadOf = (team) => team.categories.find((category) => category.lead && category.bots.length) ?? null;

const teamLines = (team, categoryIds, bots) =>
  team.categories
    .filter((category) => categoryIds.includes(category.id) && !category.lead && category.bots.length)
    .map((category) => `- \`${category.id}\` (${category.name}): ${category.bots.map((id) => bots.find((bot) => bot.id === id)).filter(Boolean).map((bot) => `${bot.name}${bot.description ? ` — ${bot.description.slice(0, 160)}` : ""}`).join("; ")}`);

export const directorPlanPrompt = ({ team, text, categoryIds, bots, projectPath }) =>
  [
    `Diriges el equipo «${team.name}». Te llega una tarea: no la hagas tú. Léela, mira el proyecto lo necesario para entenderla y repártela entre tu equipo.`,
    projectPath ? `El proyecto está en ${projectPath}.` : "",
    "",
    "## Tu equipo (categoría: bots)",
    "",
    ...teamLines(team, categoryIds, bots),
    "",
    "## La tarea",
    "",
    text,
    "",
    "## Cómo repartir",
    "",
    "- Ordena en fases: lo que otro necesita para empezar va en una fase antes (por ejemplo UX define el comportamiento, UI el aspecto, y después frontend y backend lo construyen en paralelo). Los de una misma fase trabajan a la vez.",
    "- Usa solo las categorías que de verdad hacen falta: si la tarea no toca el backend, no le des trabajo al backend.",
    "- A cada una dale un encargo concreto: qué entrega, en qué archivos o pantalla, y qué no debe tocar. Ellos ven lo que entregaron las fases anteriores.",
    "- Si hay que decidir algo de diseño o de código, decídelo tú en el encargo: que nadie tenga que adivinar.",
    "",
    "## Formato",
    "",
    "Cierra tu respuesta con el plan en un bloque ```json exactamente así (categoria es el id entre acentos graves de arriba):",
    "",
    "```json",
    '{"resumen": "una línea con la idea", "fases": [{"fase": 1, "asignaciones": [{"categoria": "ux", "tarea": "..."}]}]}',
    "```",
  ]
    .filter((line, index, lines) => line || lines[index - 1])
    .join("\n");

// El último bloque ```json del director, solo con categorías elegidas que tienen bots; fases sin trabajo se caen.
export const parseTeamPlan = (raw, team, categoryIds) => {
  const blocks = [...String(raw).matchAll(/```json\s*([\s\S]*?)```/g)];
  const valid = new Set(team.categories.filter((category) => categoryIds.includes(category.id) && !category.lead && category.bots.length).map((category) => category.id));
  try {
    const data = JSON.parse(blocks.at(-1)?.[1] ?? "");
    const waves = (Array.isArray(data.fases) ? data.fases : [])
      .map((wave) => (Array.isArray(wave?.asignaciones) ? wave.asignaciones : []).filter((entry) => valid.has(String(entry?.categoria)) && String(entry?.tarea ?? "").trim()).map((entry) => ({ categoryId: String(entry.categoria), text: String(entry.tarea).trim().slice(0, 4000) })))
      .filter((wave) => wave.length)
      .slice(0, 6);
    return waves.length ? { summary: String(data.resumen ?? "").slice(0, 300), waves } : null;
  } catch {
    return null;
  }
};

const earlierResults = (task, wave) =>
  task.runs
    .filter((run) => run.step === "trabajo" && run.wave < wave && run.result)
    .map((run) => `### ${run.botName ?? run.botId} (${run.categoryId}, fase ${run.wave})\n\n${run.result}`);

export const memberPrompt = ({ team, category, bot, others, task, assignment, wave, projectPath }) =>
  [
    `Tarea del equipo «${team.name}», categoría «${category.name}», fase ${wave}. El director repartió el trabajo; esta es tu parte como ${bot.name}.${others.length ? ` En esta fase trabajan contigo: ${others.join(", ")}; no hagas lo suyo.` : ""}`,
    projectPath ? `El proyecto está en ${projectPath}: léelo y trabaja ahí.` : "",
    "",
    "## Tu encargo",
    "",
    assignment,
    "",
    "## La tarea completa (para contexto)",
    "",
    task.text,
    ...(earlierResults(task, wave).length ? ["", "## Lo que entregaron las fases anteriores", "", ...earlierResults(task, wave)] : []),
    "",
    "## Al terminar",
    "",
    "- Cierra con un resumen corto (3 a 6 líneas) que empiece con «Resultado:»: qué hiciste, qué archivos tocaste y qué queda para otro.",
    "- Anota en tu MEMORY.md lo que aprendiste en esta tarea que te sirva la próxima vez en este proyecto (una línea por dato, sin repetir lo que ya está). Así subes de nivel.",
  ]
    .filter((line, index, lines) => line || lines[index - 1])
    .join("\n");

export const directorReviewPrompt = ({ team, task, projectPath }) =>
  [
    `Diriges el equipo «${team.name}». Tu equipo terminó la tarea que repartiste: revisa que esté completa y bien hecha.`,
    projectPath ? `El proyecto está en ${projectPath}.` : "",
    "",
    "## La tarea",
    "",
    task.text,
    "",
    "## Lo que entregó cada uno",
    "",
    ...task.runs.filter((run) => run.step === "trabajo").map((run) => `### ${run.botName ?? run.botId} (${run.categoryId}, fase ${run.wave}, ${run.state})\n\n${run.result || "Sin resumen."}`),
    "",
    "## Qué hacer",
    "",
    "- Mira los archivos que tocaron: que encajen entre sí (lo que el frontend llama existe en el backend, lo que dijo UX está en la UI) y que compile.",
    "- Si algo chico quedó suelto o no encaja, arréglalo tú. Si falta algo grande, dilo.",
    "- Cierra con «Resultado:» en 3 a 6 líneas para el dueño: qué quedó, dónde verlo y qué falta si falta algo.",
    "- Anota en tu MEMORY.md cómo conviene repartir este tipo de tareas en este equipo.",
  ]
    .filter((line, index, lines) => line || lines[index - 1])
    .join("\n");
