// Bots: compañeros con nombre, mascota, memoria y automatizaciones que viven en una carpeta (como los de Orca). La lista
// va en bots.json; cada bot tiene su carpeta en ~/bots/<slug> con BOT.md (quién es) y MEMORIA.md (lo que aprende).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const BOTS_FILE = join(homedir(), ".config", "react-scan-lens", "bots.json");
const BOTS_DIR = join(homedir(), "bots");
const AGENTS = new Set(["claude", "codex"]);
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
  writeFileSync(join(folder, "BOT.md"), botMarkdown({ name, description, agent, template }));
  // Claude Code lee CLAUDE.md al abrir el chat del bot: así sabe quién es y guarda lo que aprende en MEMORIA.md.
  writeFileSync(join(folder, "CLAUDE.md"), `Eres ${name}, un bot de Workspaces. Quién eres y qué haces está en BOT.md: léelo al empezar.\n\nTu memoria es MEMORIA.md. Léela al empezar y, cuando aprendas algo que valga la pena recordar (una preferencia, una decisión, un dato de un proyecto), agrégalo ahí en una línea con la fecha. Habla en español.\n`);
  if (!existsSync(join(folder, "MEMORIA.md"))) writeFileSync(join(folder, "MEMORIA.md"), `# Memoria de ${name}\n\nLo que este bot aprende de los workspaces que lo llaman.\n`);
  mkdirSync(join(homedir(), ".config", "react-scan-lens"), { recursive: true });
  writeFileSync(BOTS_FILE, `${JSON.stringify([...bots, bot], null, 2)}\n`);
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
