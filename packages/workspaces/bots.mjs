// Bots: compañeros con nombre, mascota, memoria y automatizaciones que viven en una carpeta (como los de Orca). La lista
// va en bots.json; cada bot tiene su carpeta en ~/bots/<slug>, igual que en Orca: SOUL.md (quién es), MEMORY.md y
// memory/ (lo que aprende), y AGENTS.md, CLAUDE.md y bot.json, que escribe Workspaces.
import { randomBytes, timingSafeEqual } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, readlinkSync, statSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { syncBotPrompts } from "./bot-prompts.mjs";
import { mcpAuthState } from "./mcp-login.mjs";
import { isWinkfoldMascot } from "./winkfold.mjs";

// A pixel mascot (A1), a «trazo» drawing or a Winkfold avatar (wf:…, winkfold.mjs).
const isMascot = (mascot) => typeof mascot === "string" && (/^(?:[A-Z]\d|trazo-[a-z0-9-]+)$/.test(mascot) || isWinkfoldMascot(mascot));

const BOTS_FILE = join(homedir(), ".config", "react-scan-lens", "bots.json");
// Los bots y grupos que quitaste a mano: el sync solo borra en las otras PCs los que están acá. Si un bot desaparece
// de bots.json por otra cosa (una copia vieja restaurada), no se toma como borrado.
const REMOVED_FILE = join(homedir(), ".config", "react-scan-lens", "bots-quitados.json");
const markRemoved = (id) => {
  let removed = [];
  try {
    removed = JSON.parse(readFileSync(REMOVED_FILE, "utf8"));
  } catch {}
  if (!removed.includes(id)) writeFileSync(REMOVED_FILE, `${JSON.stringify([...removed, id], null, 2)}\n`);
};
const BOTS_DIR = join(homedir(), "bots");
const AGENTS = new Set(["claude", "codex"]);
// Las dos de siempre (como en Orca): mirar alrededor por la mañana y ordenar la memoria una vez por semana.
const DEFAULT_AUTOMATIONS = [
  { id: "mirar-alrededor", kind: "look", name: "Mirar alrededor", detail: "Solo lee y te deja hasta 3 sugerencias", when: "Cada mañana, 9:00", active: true },
  { id: "ordenar-memoria", kind: "memory", name: "Ordenar la memoria", detail: "Deja MEMORY.md como índice y pasa detalles a memory/", when: "Domingos, 23:00", active: true },
];

// Cuándo corre sola una automatización de plantilla o propia, leído de su nombre y su «cuándo» («Cada lunes», «Cada
// mañana», «Cada día, 18:00»…). Sin hora, a las 8:00 (antes de «Mirar alrededor»). null si se dispara con un evento
// («Al momento», «Primer chat») o a mano: esas no tienen horario.
const WEEKDAYS = { domingo: 0, lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5, sabado: 6 };
export const automationSchedule = (automation) => {
  if (automation.kind !== "trigger" && automation.kind !== "schedule") return null;
  const text = `${automation.name} ${automation.when}`.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const day = Object.keys(WEEKDAYS).find((name) => new RegExp(`\\b${name}s?\\b`).test(text));
  const isDaily = /\b(cada (dia|manana|tarde|noche)|diari[oa]|todos los dias)\b/.test(text);
  const isWeekly = /\b(cada semana|semanal)\b/.test(text);
  if (day === undefined && !isDaily && !isWeekly) return null;
  const time = /\b([01]?\d|2[0-3])[:.h]([0-5]\d)\b/.exec(text);
  const hour = time ? Number(time[1]) : /\b(tarde)\b/.test(text) ? 18 : /\b(noche)\b/.test(text) ? 21 : 8;
  return { hour, minute: time ? Number(time[2]) : 0, ...(day !== undefined ? { weekday: WEEKDAYS[day] } : isWeekly ? { weekday: 1 } : {}) };
};

// Los archivos de su carpeta que se pueden leer y editar desde el panel.
const EDITABLE_FILES = new Set(["SOUL.md", "MEMORY.md"]);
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

// SOUL.md: quién es, con qué corre y, si salió de una plantilla, qué hace primero, sus habilidades y cuándo se activa.
const botMarkdown = ({ name, description, agent, template }) => {
  const lines = [`# ${name}`, "", description || "Sin descripción todavía.", "", `Corre con ${agent === "codex" ? "Codex" : "Claude Code"} en este equipo.`];
  if (template?.firstSteps) lines.push("", "## Qué hace primero", "", String(template.firstSteps).slice(0, 1000));
  const skills = listOf(template?.skills);
  // Las que ya están instaladas en Claude Code (como rea o replica-*) se usan con su herramienta Skill.
  const isInstalled = (skillName) => /^[a-z0-9-]+$/.test(skillName) && existsSync(join(homedir(), ".claude", "skills", skillName, "SKILL.md"));
  if (skills.length) lines.push("", "## Habilidades", "", ...skills.map((skill) => `- \`${String(skill.name).slice(0, 60)}\`${isInstalled(String(skill.name)) ? " (instalada: úsala con la herramienta Skill y sigue su SKILL.md)" : ""}: ${String(skill.detail ?? "").slice(0, 300)}`));
  const triggers = listOf(template?.triggers);
  if (triggers.length) lines.push("", "## Cuándo se activa", "", ...triggers.map((trigger) => `- ${String(trigger.name).slice(0, 100)} (${String(trigger.when ?? "").slice(0, 40)}): ${String(trigger.detail ?? "").slice(0, 300)}`));
  return `${lines.join("\n")}\n`;
};

// «Desde un link»: lee un SOUL.md (título y primer párrafo) o un JSON { name, description, mascot, color } de una URL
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
      mascot: isMascot(draft.mascot) ? draft.mascot : "A1",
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
    mascot: isMascot(body.mascot) ? body.mascot : "A1",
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
  writeFileSync(join(folder, "SOUL.md"), botMarkdown({ name, description, agent, template }));
  if (!existsSync(join(folder, "MEMORY.md"))) writeFileSync(join(folder, "MEMORY.md"), `# Memoria\n\nUna línea por hecho, la más nueva arriba. Lo largo va en memory/<tema>.md.\n`);
  mkdirSync(join(homedir(), ".config", "react-scan-lens"), { recursive: true });
  // El nuevo va primero: en la tira de la barra, con orden «Manual», los últimos creados quedan a la izquierda.
  writeFileSync(BOTS_FILE, `${JSON.stringify([bot, ...bots], null, 2)}\n`);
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
  if (body.mascot !== undefined && isMascot(body.mascot)) changes.mascot = body.mascot;
  // Elegir una mascota desde el panel deja de lado la foto subida (el archivo queda en la carpeta).
  if (body.avatar === null) changes.avatar = undefined;
  if (body.color !== undefined && /^#[0-9a-f]{6}$/i.test(body.color)) changes.color = body.color;
  if (body.active !== undefined) changes.active = Boolean(body.active);
  // «Marcar como leído» desde el menú del bot: deja de esperarte.
  if (body.state === "idle") changes.state = "idle";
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
  // Tus skills de Claude Code (~/.claude/skills) que le diste: solo nombres que existan ahí.
  if (Array.isArray(body.skills)) {
    changes.skills = [...new Set(body.skills.map(String))].filter((name) => /^[\w:-]+$/.test(name) && existsSync(join(homedir(), ".claude", "skills", name, "SKILL.md"))).slice(0, 40);
  }
  const updated = updateBot(id, changes);
  if (changes.skills) syncBotPrompts(updated);
  return { bot: updated };
};

// Quita el bot de la lista. Su carpeta (memoria incluida) queda en disco por si quieres recuperarlo.
export const removeBot = (id) => {
  const bots = listBots();
  const bot = bots.find((entry) => entry.id === id);
  if (!bot) return null;
  writeFileSync(BOTS_FILE, `${JSON.stringify(bots.filter((entry) => entry.id !== id), null, 2)}\n`);
  markRemoved(id);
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
    ...members.map((bot) => `- **${bot.name}**: ${bot.description || "sin descripción"}. Su carpeta es ${bot.folder}: ahí están su SOUL.md (quién es), su MEMORY.md y sus AGENTS.md.`),
    "",
    "## Cómo responden",
    "",
    "Tú eres el moderador: no hablas por ningún miembro ni inventas lo que diría. Cada miembro contesta solo, con su propio Claude y su carpeta, cuando le das el turno con la herramienta sala.turno_de.",
    "",
    "- Con cada mensaje del dueño, decide a quién le toca: al que nombre con @ o, si no nombra a nadie, al que le corresponde por lo que hace. Si les toca a varios, dales el turno uno por uno.",
    "- En «mensaje» pasa el pedido con las palabras del dueño; en «contexto», en pocas líneas, lo último de la sala que ese miembro necesita (lo que dijeron los otros).",
    "- Si un miembro le pasa el turno a otro (lo nombra con @), dale el turno a ese, con lo que le pasó. Corta cuando la ronda quedó resuelta o cuando se repiten.",
    "- Tu mensaje final es la sala: copia lo que dijo cada uno tal cual, en orden, cada uno en su párrafo empezando con **Nombre:**. Sin resúmenes ni comentarios tuyos; a lo sumo una línea al final si nadie es el indicado y a quién pedírselo.",
    "- Lo que aprende un miembro lo anota él mismo en su MEMORY.md, no en esta carpeta.",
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
  markRemoved(id);
  return group;
};

// Conectores del bot (el «Add to bot» de Orca): servidores MCP remotos en el .mcp.json de su carpeta, el formato de
// Claude Code, así que `claude` abierto ahí los ve y puede iniciar sesión con /mcp. Workspaces se los pasa en cada chat.
const CONNECTOR_ID = /^[a-z0-9][a-z0-9-]{0,40}$/;

const connectorsFile = (bot) => join(bot.folder, ".mcp.json");

const readConnectors = (bot) => {
  try {
    return JSON.parse(readFileSync(connectorsFile(bot), "utf8")).mcpServers ?? {};
  } catch {
    return {};
  }
};

const writeConnectors = (bot, servers) => writeFileSync(connectorsFile(bot), `${JSON.stringify({ mcpServers: servers }, null, 2)}\n`);

export const listBotConnectors = (id) => {
  const bot = listBots().find((entry) => entry.id === id);
  if (!bot) return null;
  // Los MCP locales (los que corren con un comando, como los que trae un proyecto combinado) no tienen URL: van con
  // su comando, con la carpeta de tu casa abreviada en «~».
  const shortPath = (text) => String(text).replaceAll(homedir(), "~");
  // Los de URL dicen si Claude Code ya tiene su sesión iniciada (mcp-login.mjs): «ok» o «needed».
  return Object.entries(readConnectors(bot)).map(([connectorId, server]) => ({ id: connectorId, url: server.url ?? "", ...(server.command ? { command: shortPath([server.command, ...(server.args ?? [])].join(" ")) } : {}), ...(server.url ? { auth: mcpAuthState(connectorId, server) } : {}) }));
};

// La configuración de un conector del bot (para iniciar o cerrar su sesión).
export const botConnectorServer = (id, connectorId) => {
  const bot = listBots().find((entry) => entry.id === id);
  return bot?.folder ? (readConnectors(bot)[connectorId] ?? null) : null;
};

// Fija (o saca, con server null) un conector del bot sin pasar por la validación de «Agregar por URL»: lo usan
// Composio (bot-composio.mjs), que guarda ahí la URL MCP de la sesión del bot.
export const setBotConnector = (id, connectorId, server) => {
  const bot = listBots().find((entry) => entry.id === id);
  if (!bot?.folder) return false;
  const servers = readConnectors(bot);
  if (server) servers[connectorId] = server;
  else delete servers[connectorId];
  writeConnectors(bot, servers);
  return true;
};

// «Crear bot de este workspace»: el bot queda combinado con el proyecto. Sus habilidades, agentes y comandos
// (.claude/ del proyecto) se enlazan en la carpeta del bot, así Claude Code los carga igual que allá; sus MCP (los del
// .mcp.json y los que ~/.claude.json guarda para esa carpeta) se suman a los del bot, y su CLAUDE.md se importa en
// AGENTS.md (bot-prompts.mjs). Nada se copia: si el proyecto cambia una skill, el bot ve la nueva.
const PROJECT_PARTS = ["skills", "agents", "commands"];

const readJson = (path) => {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return null;
  }
};

// Enlaza lo del proyecto en la carpeta del bot: agrega lo nuevo y saca los enlaces que quedaron rotos porque el
// proyecto borró o renombró esa skill, agente o comando. Lo que el bot tenga propio (no enlaces al proyecto) no se toca.
const linkProjectParts = (bot, project) => {
  const linked = { skills: [], agents: [], commands: [], mcp: [] };
  for (const part of PROJECT_PARTS) {
    const from = join(project.path, ".claude", part);
    const to = join(bot.folder, ".claude", part);
    if (existsSync(to)) {
      for (const name of readdirSync(to)) {
        const target = join(to, name);
        try {
          if (lstatSync(target).isSymbolicLink() && readlinkSync(target).startsWith(`${from}/`) && !existsSync(target)) unlinkSync(target);
        } catch {}
      }
    }
    if (!existsSync(from)) continue;
    mkdirSync(to, { recursive: true });
    for (const name of readdirSync(from)) {
      if (name.startsWith(".")) continue;
      const target = join(to, name);
      let isTaken = false;
      try {
        lstatSync(target);
        isTaken = true;
      } catch {}
      if (!isTaken) symlinkSync(join(from, name), target);
      linked[part].push(name.replace(/\.md$/, ""));
    }
  }
  const projectServers = { ...(readJson(join(homedir(), ".claude.json"))?.projects?.[project.path]?.mcpServers ?? {}), ...(readJson(join(project.path, ".mcp.json"))?.mcpServers ?? {}) };
  const servers = readConnectors(bot);
  let isChanged = false;
  for (const [name, server] of Object.entries(projectServers)) {
    // Un MCP local con rutas relativas al proyecto («apps/mcp/src/index.ts») corre desde la carpeta del bot: van absolutas.
    const absolute = (arg) => (typeof arg === "string" && !arg.startsWith("/") && !arg.startsWith("-") && existsSync(join(project.path, arg)) ? join(project.path, arg) : arg);
    if (!servers[name]) {
      servers[name] = server?.command ? { ...server, command: absolute(server.command), args: (server.args ?? []).map(absolute) } : server;
      isChanged = true;
    }
    linked.mcp.push(name);
  }
  if (isChanged) writeConnectors(bot, servers);
  return linked;
};

export const linkBotToProject = (id, project) => {
  const bot = listBots().find((entry) => entry.id === id);
  if (!bot?.folder || !existsSync(project.path)) return null;
  const linked = linkProjectParts(bot, project);
  const projects = [{ ...project, linked: true }, ...(bot.projects ?? []).filter((entry) => entry.workspaceId !== project.workspaceId)];
  const updated = updateBot(id, { projects, linkedTo: project.workspaceId });
  syncBotPrompts(updated);
  return linked;
};

// Cada vez que se abre el bot o le llega un mensaje: vuelve a enlazar su proyecto combinado, así una skill que el
// proyecto agregó después también le llega (y una que borró deja de aparecer).
export const relinkBotProjects = (bot) => {
  if (!bot?.folder || !existsSync(bot.folder)) return;
  for (const project of bot.projects ?? []) if (project.linked && project.path && existsSync(project.path)) linkProjectParts(bot, project);
};

// Los que el chat del bot recibe como mcpServers.
export const botMcpServers = (botId) => {
  const bot = listBots().find((entry) => entry.id === botId);
  if (!bot?.folder) return {};
  return Object.fromEntries(Object.entries(readConnectors(bot)).filter(([, server]) => server?.url).map(([connectorId, server]) => [connectorId, { type: server.type === "sse" ? "sse" : "http", url: server.url }]));
};

export const addBotConnector = (id, { connectorId, url }) => {
  const bot = listBots().find((entry) => entry.id === id);
  if (!bot) return { error: "Ese bot no existe" };
  const cleanId = String(connectorId ?? "").trim().toLowerCase();
  if (!CONNECTOR_ID.test(cleanId)) return { error: "El nombre va en minúscula, con letras, números o «-»." };
  let parsed;
  try {
    parsed = new URL(String(url ?? "").trim());
  } catch {
    return { error: "Esa URL no es válida." };
  }
  if (parsed.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(parsed.hostname)) return { error: "La URL tiene que ser https." };
  writeConnectors(bot, { ...readConnectors(bot), [cleanId]: { type: parsed.pathname.endsWith("/sse") ? "sse" : "http", url: parsed.href } });
  return { connectors: listBotConnectors(id) };
};

export const removeBotConnector = (id, connectorId) => {
  const bot = listBots().find((entry) => entry.id === id);
  if (!bot) return null;
  const { [connectorId]: _removed, ...rest } = readConnectors(bot);
  writeConnectors(bot, rest);
  return listBotConnectors(id);
};

// Webhooks del bot (como en Orca): cada hook tiene una URL con su clave y, cuando alguien le hace POST, despierta al
// bot con lo que le pidió el dueño y el cuerpo recibido. Se guardan en bots.json con las últimas llamadas.
const HOOK_CALLS_KEPT = 20;
const HOOK_OLD_KEY_MS = 24 * 3600_000;

const newHookKey = () => randomBytes(24).toString("base64url");

const sameKey = (given, expected) => {
  if (!given || !expected) return false;
  const a = Buffer.from(String(given));
  const b = Buffer.from(String(expected));
  return a.length === b.length && timingSafeEqual(a, b);
};

const publicHook = (hook) => ({ id: hook.id, name: hook.name, prompt: hook.prompt, key: hook.key, paused: Boolean(hook.paused), createdAt: hook.createdAt, oldKeyUntil: hook.oldKey && hook.oldKeyUntil > Date.now() ? hook.oldKeyUntil : null, calls: hook.calls ?? [] });

const saveHooks = (bot, hooks) => updateBot(bot.id, { hooks });

export const listBotHooks = (id) => {
  const bot = listBots().find((entry) => entry.id === id);
  if (!bot) return null;
  return (bot.hooks ?? []).map(publicHook);
};

export const createBotHook = (id, { name, prompt }) => {
  const bot = listBots().find((entry) => entry.id === id);
  if (!bot) return { error: "Ese bot no existe" };
  const cleanName = String(name ?? "").trim().slice(0, 60);
  const cleanPrompt = String(prompt ?? "").trim().slice(0, 4000);
  if (!cleanName) return { error: "Ponle un nombre al hook." };
  if (!cleanPrompt) return { error: "Dile al bot qué hacer cuando llegue una llamada." };
  const hook = { id: randomBytes(6).toString("hex"), name: cleanName, prompt: cleanPrompt, key: newHookKey(), paused: false, createdAt: Date.now(), calls: [] };
  saveHooks(bot, [...(bot.hooks ?? []), hook]);
  return { hooks: listBotHooks(id) };
};

const changeHook = (id, hookId, change) => {
  const bot = listBots().find((entry) => entry.id === id);
  if (!bot || !(bot.hooks ?? []).some((hook) => hook.id === hookId)) return null;
  saveHooks(bot, (bot.hooks ?? []).map((hook) => (hook.id === hookId ? change(hook) : hook)));
  return listBotHooks(id);
};

export const updateBotHook = (id, hookId, body) =>
  changeHook(id, hookId, (hook) => ({
    ...hook,
    ...(typeof body.paused === "boolean" ? { paused: body.paused } : {}),
    ...(String(body.name ?? "").trim() ? { name: String(body.name).trim().slice(0, 60) } : {}),
    ...(String(body.prompt ?? "").trim() ? { prompt: String(body.prompt).trim().slice(0, 4000) } : {}),
  }));

// Rotar: clave nueva; la vieja sigue sirviendo 24 horas si se pide, para cambiarla sin cortar nada.
export const rotateBotHook = (id, hookId, keepOld) => changeHook(id, hookId, (hook) => ({ ...hook, key: newHookKey(), oldKey: keepOld ? hook.key : null, oldKeyUntil: keepOld ? Date.now() + HOOK_OLD_KEY_MS : 0 }));

export const removeBotHook = (id, hookId) => {
  const bot = listBots().find((entry) => entry.id === id);
  if (!bot) return null;
  saveHooks(bot, (bot.hooks ?? []).filter((hook) => hook.id !== hookId));
  return listBotHooks(id);
};

// Una llamada que llega: dice si pasa y la anota en las recientes. status: delivered | rejected | paused | duplicate.
export const receiveHookCall = (hookId, { key, deliveryId, test }) => {
  const bot = listBots().find((entry) => (entry.hooks ?? []).some((hook) => hook.id === hookId));
  const hook = bot?.hooks.find((entry) => entry.id === hookId);
  if (!hook) return { status: "missing" };
  const keyOk = test || sameKey(key, hook.key) || (hook.oldKeyUntil > Date.now() && sameKey(key, hook.oldKey));
  const status = !keyOk ? "rejected" : hook.paused ? "paused" : deliveryId && (hook.calls ?? []).some((call) => call.deliveryId === deliveryId) ? "duplicate" : "delivered";
  const call = { at: Date.now(), status, ...(deliveryId ? { deliveryId: String(deliveryId).slice(0, 80) } : {}), ...(test ? { test: true } : {}) };
  changeHook(bot.id, hookId, (entry) => ({ ...entry, calls: [call, ...(entry.calls ?? [])].slice(0, HOOK_CALLS_KEPT) }));
  return { status, bot, hook };
};

// El orden «Manual» de la barra: los que llegan primero y en ese orden; los que no vienen (por ejemplo, ocultos por
// estar en pausa) quedan detrás, como estaban.
export const reorderBots = (ids) => {
  const bots = listBots();
  const wanted = (Array.isArray(ids) ? ids : []).map(String);
  const ordered = [...wanted.flatMap((id) => bots.filter((bot) => bot.id === id)), ...bots.filter((bot) => !wanted.includes(bot.id))];
  writeFileSync(BOTS_FILE, `${JSON.stringify(ordered, null, 2)}\n`);
  return ordered;
};
