// Bots: compañeros con nombre, mascota, memoria y automatizaciones que viven en una carpeta (como los de Orca). La lista
// va en bots.json; cada bot tiene su carpeta en ~/bots/<slug> con BOT.md (quién es) y MEMORIA.md (lo que aprende).
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { syncBotPrompts } from "./bot-prompts.mjs";

const BOTS_FILE = join(homedir(), ".config", "react-scan-lens", "bots.json");
const BOTS_DIR = join(homedir(), "bots");
const AGENTS = new Set(["claude", "codex"]);
// Las dos de siempre (como en Orca): mirar alrededor por la mañana y ordenar la memoria una vez por semana.
const DEFAULT_AUTOMATIONS = [
  { id: "mirar-alrededor", kind: "look", name: "Mirar alrededor", detail: "Solo lee y te deja hasta 3 sugerencias", when: "Cada mañana, 9:00", active: true },
  { id: "ordenar-memoria", kind: "memory", name: "Ordenar la memoria", detail: "Deja MEMORIA.md como índice y pasa detalles a memoria/", when: "Domingos, 23:00", active: true },
];
// Los archivos de su carpeta que se pueden leer y editar desde el panel.
const EDITABLE_FILES = new Set(["BOT.md", "MEMORIA.md", "CLAUDE.md"]);
const IMAGE_TYPES = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

export const listBots = () => {
  try {
    const bots = JSON.parse(readFileSync(BOTS_FILE, "utf8"));
    return Array.isArray(bots) ? bots : [];
  } catch {
    return [];
  }
};

const slugOf = (name) =>
  name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "bot";

const freeSlug = (base, bots) => {
  let slug = base;
  for (let index = 2; bots.some((bot) => bot.id === slug) || existsSync(join(BOTS_DIR, slug)); index += 1) slug = `${base}-${index}`;
  return slug;
};

const listOf = (value) => (Array.isArray(value) ? value.slice(0, 10).filter((entry) => entry && typeof entry === "object") : []);

// BOT.md: quién es, con qué corre y, si salió de una plantilla, qué hace primero, sus habilidades y cuándo se activa.
const botMarkdown = ({ name, description, agent, template }) => {
  const lines = [`# ${name}`, "", description || "Sin descripción todavía.", "", `Corre con ${agent === "codex" ? "Codex" : "Claude Code"} en este equipo.`];
  if (template?.firstSteps) lines.push("", "## Qué hace primero", "", String(template.firstSteps).slice(0, 1000));
  const skills = listOf(template?.skills);
  if (skills.length) lines.push("", "## Habilidades", "", ...skills.map((skill) => `- \`${String(skill.name).slice(0, 60)}\`: ${String(skill.detail ?? "").slice(0, 300)}`));
  const triggers = listOf(template?.triggers);
  if (triggers.length) lines.push("", "## Cuándo se activa", "", ...triggers.map((trigger) => `- ${String(trigger.name).slice(0, 100)} (${String(trigger.when ?? "").slice(0, 40)}): ${String(trigger.detail ?? "").slice(0, 300)}`));
  return `${lines.join("\n")}\n`;
};

// «Desde un link»: lee un BOT.md (título y primer párrafo) o un JSON { name, description, mascot, color } de una URL
// http(s) y lo devuelve como borrador para el modal «Nuevo bot». No crea nada.
export const draftFromLink = async (rawUrl) => {
  let url;
  try {
    url = new URL(String(rawUrl ?? ""));
  } catch {
    return { error: "Ese link no es válido" };
  }
  if (!["http:", "https:"].includes(url.protocol)) return { error: "El link tiene que empezar con http o https" };
  // Los links de GitHub a un archivo se leen en crudo.
  if (url.hostname === "github.com" && url.pathname.includes("/blob/")) url = new URL(`https://raw.githubusercontent.com${url.pathname.replace("/blob/", "/")}`);
  let text;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(10_000), headers: { accept: "application/json, text/markdown, text/plain" } });
    if (!response.ok) return { error: `El link respondió ${response.status}` };
    text = (await response.text()).slice(0, 200_000);
  } catch {
    return { error: "No pude leer ese link" };
  }
  let draft;
  try {
    const data = JSON.parse(text);
    draft = { name: data.name, description: data.description, mascot: data.mascot, color: data.color };
  } catch {
    const titleMatch = /^#\s+(.+)$/m.exec(text);
    const afterTitle = titleMatch ? text.slice(titleMatch.index + titleMatch[0].length) : text.replace(/^---[\s\S]*?---/, "");
    const paragraph = afterTitle.split(/\n\s*\n/).map((block) => block.trim()).find((block) => block && !/^[#<!`|>\[-]/.test(block));
    const title = titleMatch?.[1];
    draft = { name: title, description: paragraph };
  }
  const name = String(draft.name ?? "").trim().slice(0, 60);
  if (!name) return { error: "No encontré un nombre de bot en ese link" };
  return {
    draft: {
      name,
      description: String(draft.description ?? "").replace(/\s+/g, " ").trim().slice(0, 500),
      mascot: /^[A-Z]\d$/.test(draft.mascot ?? "") ? draft.mascot : "A1",
      color: /^#[0-9a-f]{6}$/i.test(draft.color ?? "") ? draft.color : "#7dd3fc",
    },
  };
};

// body: { name, description?, mascot?, color?, agent?, image? (data URL), template? }. Devuelve el bot creado.
export const createBot = (body) => {
  const name = String(body.name ?? "").trim().slice(0, 60);
  if (!name) return { error: "Ponle un nombre al bot" };
  const bots = listBots();
  const id = freeSlug(slugOf(name), bots);
  const folder = join(BOTS_DIR, id);
  mkdirSync(folder, { recursive: true });
  const description = String(body.description ?? "").trim().slice(0, 500);
  const agent = AGENTS.has(body.agent) ? body.agent : "claude";
  const bot = {
    id,
    name,
    description,
    mascot: /^[A-Z]\d$/.test(body.mascot ?? "") ? body.mascot : "A1",
    color: /^#[0-9a-f]{6}$/i.test(body.color ?? "") ? body.color : "#7dd3fc",
    agent,
    folder,
    state: "idle",
    createdAt: new Date().toISOString(),
  };
  const image = /^data:(image\/[a-z]+);base64,(.+)$/.exec(String(body.image ?? ""));
  if (image && IMAGE_TYPES[image[1]]) {
    const file = `avatar.${IMAGE_TYPES[image[1]]}`;
    writeFileSync(join(folder, file), Buffer.from(image[2], "base64"));
    bot.avatar = file;
  }
  const template = body.template && typeof body.template === "object" ? body.template : null;
  if (template?.id) bot.template = String(template.id).slice(0, 60);
  bot.active = true;
  bot.staleDays = 5;
  bot.notifications = { permission: true, done: true, failed: true };
  bot.automations = [
    ...listOf(template?.triggers).map((trigger, index) => ({ id: `plantilla-${index + 1}`, kind: "trigger", name: String(trigger.name).slice(0, 100), detail: String(trigger.detail ?? "").slice(0, 200), when: String(trigger.when ?? "").slice(0, 40), active: true })),
    ...DEFAULT_AUTOMATIONS.map((automation) => ({ ...automation })),
  ];
  writeFileSync(join(folder, "BOT.md"), botMarkdown({ name, description, agent, template }));
  // Claude Code lee CLAUDE.md al abrir el chat del bot: importa REGLAS.md (las reglas de Orca, que escribe
  // syncBotPrompts) y suma lo que el dueño quiera agregar.
  writeFileSync(join(folder, "CLAUDE.md"), `@REGLAS.md\n\n# Notas para ${name}\n\nLo que escribas aquí se suma a REGLAS.md. Quién es y qué hace está en BOT.md; lo que aprende, en MEMORIA.md.\n`);
  if (!existsSync(join(folder, "MEMORIA.md"))) writeFileSync(join(folder, "MEMORIA.md"), `# Memoria\n\nUna línea por hecho, la más nueva arriba. Los detalles van en memoria/<tema>.md.\n`);
  mkdirSync(join(homedir(), ".config", "react-scan-lens"), { recursive: true });
  writeFileSync(BOTS_FILE, `${JSON.stringify([...bots, bot], null, 2)}\n`);
  syncBotPrompts(bot);
  return { bot };
};

// Ruta absoluta de la imagen propia de un bot, si la tiene.
export const botAvatarPath = (id) => {
  const bot = listBots().find((entry) => entry.id === id);
  return bot?.avatar ? join(bot.folder, bot.avatar) : null;
};

// Guarda campos sueltos de un bot (por ahora, el workspace donde corre su chat).
export const updateBot = (id, changes) => {
  const bots = listBots();
  const index = bots.findIndex((bot) => bot.id === id);
  if (index === -1) return null;
  bots[index] = { ...bots[index], ...changes };
  writeFileSync(BOTS_FILE, `${JSON.stringify(bots, null, 2)}\n`);
  return bots[index];
};

// Lo que el panel del bot puede cambiar, validado campo por campo.
export const patchBot = (id, body) => {
  const bot = listBots().find((entry) => entry.id === id);
  if (!bot) return { error: "Ese bot no existe", status: 404 };
  const changes = {};
  if (body.name !== undefined) {
    const name = String(body.name).trim().slice(0, 60);
    if (!name) return { error: "Ponle un nombre al bot", status: 400 };
    changes.name = name;
  }
  if (body.description !== undefined) changes.description = String(body.description).trim().slice(0, 500);
  if (body.mascot !== undefined && /^[A-Z]\d$/.test(body.mascot)) changes.mascot = body.mascot;
  if (body.color !== undefined && /^#[0-9a-f]{6}$/i.test(body.color)) changes.color = body.color;
  if (body.active !== undefined) changes.active = Boolean(body.active);
  if (body.staleDays !== undefined && [1, 3, 5, 7, 14, 30].includes(Number(body.staleDays))) changes.staleDays = Number(body.staleDays);
  if (body.notifications && typeof body.notifications === "object") {
    const current = bot.notifications ?? { permission: true, done: true, failed: true };
    changes.notifications = Object.fromEntries(Object.keys(current).map((key) => [key, body.notifications[key] === undefined ? current[key] : Boolean(body.notifications[key])]));
  }
  if (Array.isArray(body.automations)) {
    changes.automations = body.automations.slice(0, 20).filter((entry) => entry && typeof entry === "object" && entry.name).map((entry, index) => ({
      id: String(entry.id ?? `propia-${Date.now()}-${index}`).slice(0, 60),
      kind: ["trigger", "look", "memory", "schedule"].includes(entry.kind) ? entry.kind : "schedule",
      name: String(entry.name).trim().slice(0, 100),
      detail: String(entry.detail ?? "").trim().slice(0, 200),
      when: String(entry.when ?? "").trim().slice(0, 40),
      active: entry.active !== false,
      ...(entry.focus ? { focus: String(entry.focus).trim().slice(0, 300) } : {}),
      // La última corrida la guarda el servidor, no el panel.
      ...(bot.automations?.find((saved) => saved.id === entry.id)?.lastRunAt ? { lastRunAt: bot.automations.find((saved) => saved.id === entry.id).lastRunAt } : {}),
    }));
  }
  return { bot: updateBot(id, changes) };
};

// Quita el bot de la lista. Su carpeta (memoria incluida) queda en disco por si quieres recuperarlo.
export const removeBot = (id) => {
  const bots = listBots();
  const bot = bots.find((entry) => entry.id === id);
  if (!bot) return null;
  writeFileSync(BOTS_FILE, `${JSON.stringify(bots.filter((entry) => entry.id !== id), null, 2)}\n`);
  return bot;
};

// Los archivos de la carpeta del bot (sin entrar en subcarpetas ocultas), para la pestaña Archivos.
export const botFiles = (id) => {
  const bot = listBots().find((entry) => entry.id === id);
  if (!bot || !existsSync(bot.folder)) return null;
  return readdirSync(bot.folder, { withFileTypes: true })
    .filter((entry) => !entry.name.startsWith("."))
    .map((entry) => {
      const stats = statSync(join(bot.folder, entry.name));
      return { name: entry.name, isFolder: entry.isDirectory(), size: stats.size, mtime: stats.mtimeMs, isEditable: EDITABLE_FILES.has(entry.name) };
    })
    .sort((left, right) => Number(right.isEditable) - Number(left.isEditable) || right.mtime - left.mtime);
};

export const readBotFile = (id, name) => {
  const bot = listBots().find((entry) => entry.id === id);
  if (!bot || !EDITABLE_FILES.has(name)) return null;
  const file = join(bot.folder, name);
  return existsSync(file) ? readFileSync(file, "utf8") : "";
};

export const writeBotFile = (id, name, text) => {
  const bot = listBots().find((entry) => entry.id === id);
  if (!bot || !EDITABLE_FILES.has(name)) return false;
  writeFileSync(join(bot.folder, name), String(text ?? "").slice(0, 200_000));
  return true;
};

// Grupos de bots (como en Orca): varios bots comparten una sala, que es un workspace propio en ~/bots/grupos/<slug>.
// Su CLAUDE.md le dice a Claude quiénes son los miembros y cómo se reparten la respuesta.
const GROUPS_FILE = join(homedir(), ".config", "react-scan-lens", "bot-grupos.json");
const GROUPS_DIR = join(BOTS_DIR, "grupos");

export const listBotGroups = () => {
  try {
    const groups = JSON.parse(readFileSync(GROUPS_FILE, "utf8"));
    return Array.isArray(groups) ? groups : [];
  } catch {
    return [];
  }
};

const writeGroups = (groups) => {
  mkdirSync(join(homedir(), ".config", "react-scan-lens"), { recursive: true });
  writeFileSync(GROUPS_FILE, `${JSON.stringify(groups, null, 2)}\n`);
};

export const roomMarkdown = (group, bots = listBots()) => {
  const members = group.members.map((id) => bots.find((bot) => bot.id === id)).filter(Boolean);
  return [
    `# Sala de ${group.name}`,
    "",
    `Esta es la sala compartida de un grupo de bots de Workspaces. Miembros: ${members.map((bot) => bot.name).join(", ")}. Lo que escribe el dueño acá lo leen todos.`,
    "",
    "## Quiénes son",
    "",
    ...members.map((bot) => `- **${bot.name}**: ${bot.description || "sin descripción"}. Su carpeta es ${bot.folder}: ahí están su BOT.md (quién es), su MEMORIA.md y sus REGLAS.md.`),
    "",
    "## Cómo responden",
    "",
    "- Al empezar el chat, lee BOT.md y MEMORIA.md de cada miembro. Cada uno sigue sus REGLAS.md.",
    "- Responde el miembro al que le toca por lo que hace, o el que nombren con @. Si les toca a varios, cada uno habla en su propio párrafo, que empieza con su nombre en negrita (**Nombre:**).",
    "- Si ninguno es el indicado, dilo en una línea y sugiere a quién pedírselo.",
    "- Lo que aprende un miembro va en su propia MEMORIA.md (con fecha), no en esta carpeta.",
    "- Habla en español neutro, corto y directo.",
    "",
  ].join("\n");
};

// body: { name, members: [botId, ...] }. Pide 2 o más bots que existan.
export const createBotGroup = (body) => {
  const name = String(body.name ?? "").trim().slice(0, 60);
  if (!name) return { error: "Ponle nombre al grupo" };
  const bots = listBots();
  const members = [...new Set(Array.isArray(body.members) ? body.members.map(String) : [])].filter((id) => bots.some((bot) => bot.id === id));
  if (members.length < 2) return { error: "Elige 2 o más bots" };
  const groups = listBotGroups();
  let id = slugOf(name);
  for (let index = 2; groups.some((group) => group.id === id) || existsSync(join(GROUPS_DIR, id)); index += 1) id = `${slugOf(name)}-${index}`;
  const folder = join(GROUPS_DIR, id);
  mkdirSync(folder, { recursive: true });
  const group = { id, name, members, folder, createdAt: new Date().toISOString() };
  writeFileSync(join(folder, "CLAUDE.md"), roomMarkdown(group, bots));
  writeGroups([...groups, group]);
  return { group };
};

export const updateBotGroup = (id, changes) => {
  const groups = listBotGroups();
  const index = groups.findIndex((group) => group.id === id);
  if (index === -1) return null;
  groups[index] = { ...groups[index], ...changes };
  writeGroups(groups);
  return groups[index];
};

export const removeBotGroup = (id) => {
  const groups = listBotGroups();
  const group = groups.find((entry) => entry.id === id);
  if (!group) return null;
  writeGroups(groups.filter((entry) => entry.id !== id));
  return group;
};
