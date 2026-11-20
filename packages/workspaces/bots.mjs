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

// body: { name, description?, mascot?, color?, agent?, image? (data URL) }. Devuelve el bot creado.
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
  writeFileSync(join(folder, "BOT.md"), `# ${name}\n\n${description || "Sin descripción todavía."}\n\nCorre con ${agent === "codex" ? "Codex" : "Claude Code"} en este equipo.\n`);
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
