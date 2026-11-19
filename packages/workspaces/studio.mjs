// Estudio: mockups made in a canvas. Each estudio is a folder of HTML frames (variants, states or sizes) that a child
// session writes and keeps editing: it starts with a short brief of the session it came from plus the user's design
// rules, palette, icons, skills and references, and later receives the changes pinned on the frames. Before every
// change the frames are copied to versions/vN, so any earlier round can be compared on the canvas.
import { query } from "@anthropic-ai/claude-agent-sdk";
import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, normalize, relative } from "node:path";
import { profileEnv } from "./profiles.mjs";
import { mockupAssetBase } from "./mockups.mjs";
import { callTool } from "./references.mjs";

const STUDIO_DIRECTORY = join(homedir(), ".cache", "agentation", "estudio");
const MOCKUPS_DIRECTORY = join(homedir(), ".cache", "agentation", "mockups");
const IMPORTED_WIDTH = 1440;
const CONFIG_DIRECTORY = join(homedir(), ".config", "react-scan-lens");
const PALETTES_FILE = join(CONFIG_DIRECTORY, "palettes.json");
const DESIGN_RULES_FILE = join(homedir(), ".config", "agentation", "mockup-prompt.md");
const DESIGN_FILE = join(homedir(), ".config", "agentation", "diseno.json");
const META_FILE = "estudio.json";
const STUDIO_ID_PATTERN = /^[\w-]+$/;
const FRAME_FILE_PATTERN = /^(versions\/v\d+\/)?[\w-]+\.html$/;
const LIST_LIMIT = 100;
const BRIEF_MODEL = "haiku";
const BRIEF_TIMEOUT_MS = 45_000;
const BRIEF_ITEMS = 60;
const BRIEF_ITEM_CHARS = 1500;
const BRIEF_INPUT_CHARS = 24_000;
const VARIANTS_RANGE = [1, 6];
const PALETTE_COLORS_MAX = 24;
const TOKEN_SCAN_DEPTH = 5;
const TOKEN_SCAN_FILES = 600;
const TOKEN_FILE_BYTES = 400_000;
const TOKEN_SKIP = new Set(["node_modules", ".git", "dist", "build", "vendor", ".next", ".nuxt", "coverage", "var", "storage", ".cache", "public/build"]);
const TOKEN_PREFERRED = /(globals?|app|theme|tokens?|variables|vars|base|main|index)\.(css|scss)$/i;
const SEMANTIC_TOKEN = /(^|-)(primary|secondary|accent|background|bg|foreground|fg|surface|card|border|muted|success|danger|destructive|warning|info|purple|ink|text|ring|input|popover)(-|$)/i;
const RAW_TOKEN = /^(tw-|color-(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d+$)/i;
const APP_FOLDER = /^(src|app|resources|assets|frontend|web|styles|packages\/[^/]+\/src)\//i;
const NOISE_FOLDER = /(^|\/)(build[\w-]*|public|docs?|mockups?|examples?|tests?|fixtures|storybook-static|tmp|brevo|scratch|legacy|old)(\/|$)/i;
const COLOR_VALUE = /^(#[0-9a-f]{3,8}|(rgb|rgba|hsl|hsla|oklch|oklab|lab|lch)\([^)]*\))$/i;

export const WIDTHS = { web: 1280, movil: 390, tablet: 768 };
const STATES = ["Vacío", "Cargando", "Error", "Lleno", "Texto largo"];
const SIZES = [
  { label: "Móvil · 390", width: WIDTHS.movil },
  { label: "Tablet · 768", width: WIDTHS.tablet },
  { label: "Escritorio · 1280", width: WIDTHS.web },
];

export class StudioError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const readJson = (filePath, fallback) => {
  try {
    return JSON.parse(readFileSync(filePath, "utf8"));
  } catch {
    return fallback;
  }
};
const writeJson = (filePath, value) => {
  mkdirSync(join(filePath, ".."), { recursive: true });
  const temporary = `${filePath}.${process.pid}.tmp`;
  writeFileSync(temporary, JSON.stringify(value, null, 2));
  renameSync(temporary, filePath);
};
const clampInt = (value, [low, high], fallback) => Math.min(high, Math.max(low, Math.round(Number(value)) || fallback));
const cleanText = (value, max) => String(value ?? "").trim().slice(0, max);

// ── Palettes ───────────────────────────────────────────────────────────────────────────────────────────────────────

const cleanPalette = (palette) => ({
  id: STUDIO_ID_PATTERN.test(String(palette?.id ?? "")) ? palette.id : randomUUID(),
  name: cleanText(palette?.name, 60) || "Paleta sin nombre",
  colors: (Array.isArray(palette?.colors) ? palette.colors : [])
    .map((color) => ({ name: cleanText(color?.name, 40).replace(/^-+/, "").replace(/[^\w-]/g, "-"), value: cleanText(color?.value, 80) }))
    .filter((color) => color.name && COLOR_VALUE.test(color.value))
    .slice(0, PALETTE_COLORS_MAX),
});

export const listPalettes = () => readJson(PALETTES_FILE, []);
export const savePalette = (palette) => {
  const clean = cleanPalette(palette);
  if (!clean.colors.length) throw new StudioError(400, "La paleta necesita al menos un color");
  const palettes = listPalettes().filter((candidate) => candidate.id !== clean.id);
  writeJson(PALETTES_FILE, [...palettes, clean]);
  return clean;
};
export const deletePalette = (paletteId) => writeJson(PALETTES_FILE, listPalettes().filter((palette) => palette.id !== paletteId));

// The repo's own color tokens (custom properties with a color value), from its most likely stylesheet.
export const projectPalette = (folder) => {
  const found = [];
  const walk = (directory, depth) => {
    if (depth > TOKEN_SCAN_DEPTH || found.length >= TOKEN_SCAN_FILES) return;
    let entries = [];
    try {
      entries = readdirSync(directory, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.name.startsWith(".") && entry.name !== ".") continue;
      const path = join(directory, entry.name);
      if (entry.isDirectory()) {
        if (!TOKEN_SKIP.has(entry.name) && !TOKEN_SKIP.has(relative(folder, path))) walk(path, depth + 1);
      } else if (/\.(css|scss)$/i.test(entry.name)) found.push(path);
    }
  };
  walk(folder, 0);
  // Semantic tokens (primary, border, muted…) in an app folder win over raw scales (red-500) or docs and builds.
  const score = (path, tokens) => {
    const semantic = [...tokens.keys()].filter((name) => SEMANTIC_TOKEN.test(name)).length;
    const place = relative(folder, path);
    return semantic * 3 + tokens.size * 0.1 + (TOKEN_PREFERRED.test(path) ? 4 : 0) + (APP_FOLDER.test(place) ? 3 : 0);
  };
  let best = null;
  for (const path of found) {
    if (NOISE_FOLDER.test(relative(folder, path))) continue;
    let text = "";
    try {
      if (statSync(path).size > TOKEN_FILE_BYTES) continue;
      text = readFileSync(path, "utf8");
    } catch {
      continue;
    }
    const tokens = new Map();
    for (const match of text.matchAll(/--([\w-]+)\s*:\s*([^;}{]+)[;}]/g)) {
      const value = match[2].trim();
      if (COLOR_VALUE.test(value) && !RAW_TOKEN.test(match[1]) && !tokens.has(match[1])) tokens.set(match[1], value);
    }
    if (tokens.size < 4) continue;
    const candidate = { path, tokens, score: score(path, tokens) };
    if (!best || candidate.score > best.score) best = candidate;
  }
  if (best) {
    const ordered = [...best.tokens].sort(([first], [second]) => Number(SEMANTIC_TOKEN.test(second)) - Number(SEMANTIC_TOKEN.test(first))).slice(0, PALETTE_COLORS_MAX);
    return { id: "proyecto", name: "Tokens del proyecto", source: relative(folder, best.path), colors: ordered.map(([name, value]) => ({ name, value })) };
  }
  return null;
};

// ── Icons ──────────────────────────────────────────────────────────────────────────────────────────────────────────

export const listIconSets = async () => {
  const sets = await callTool("list_icon_sets", {});
  const preferred = readJson(DESIGN_FILE, {}).iconos ?? null;
  return {
    sets: (Array.isArray(sets) ? sets : []).map((set) => ({ set: set.set, name: set.name, icons: set.icons, styles: set.styles ?? [], defaultStyle: set.default_style ?? set.styles?.[0] ?? "" })),
    preferred: preferred ? { set: preferred.set, style: preferred.estilo } : null,
  };
};

// Iconsax for the tab groups' icon (outline rounded, the style of the rest of the app): a search, each result with its
// paths only (the editor draws them in currentColor, never the raw SVG). Fetched icons are kept for the session.
const GROUP_ICON_SET = "iconsax";
const GROUP_ICON_STYLE = "outline-rounded";
const GROUP_ICON_LIMIT = 40;
const GROUP_ICON_STARTERS = ["folder", "briefcase", "code", "home", "star", "heart", "flash", "rocket", "book", "message-bubble", "brush", "chart", "shop", "music", "camera", "global", "setting", "user", "lamp-on", "cup", "game", "monitor", "mobile", "car"];
const groupIcons = new Map();
const iconPaths = (svg) => [...String(svg ?? "").matchAll(/<path\b[^>]*?\sd="([^"]+)"/g)].map((match) => match[1]);
const groupIcon = (name) => {
  if (!groupIcons.has(name)) {
    groupIcons.set(name, callTool("get_icon", { name, set: GROUP_ICON_SET, style: GROUP_ICON_STYLE })
      .then((icon) => ({ name, paths: iconPaths(icon.svg) }))
      .catch(() => {
        groupIcons.delete(name);
        return null;
      }));
  }
  return groupIcons.get(name);
};
export const searchGroupIcons = async (text) => {
  const query = String(text ?? "").trim().slice(0, 60);
  const names = query ? ((await callTool("search_icons", { query, set: GROUP_ICON_SET, style: GROUP_ICON_STYLE, limit: GROUP_ICON_LIMIT })).icons ?? []).map((icon) => icon.name) : GROUP_ICON_STARTERS;
  const icons = await Promise.all(names.map(groupIcon));
  return { icons: icons.filter((icon) => icon && icon.paths.length) };
};

// ── Estudios ───────────────────────────────────────────────────────────────────────────────────────────────────────

const studioDirectory = (studioId) => {
  if (!STUDIO_ID_PATTERN.test(String(studioId))) throw new StudioError(400, "Estudio inválido");
  const directory = normalize(join(STUDIO_DIRECTORY, studioId));
  if (!directory.startsWith(`${STUDIO_DIRECTORY}/`) || !existsSync(join(directory, META_FILE))) throw new StudioError(404, "No existe ese estudio");
  return directory;
};
const readStudio = (studioId) => readJson(join(studioDirectory(studioId), META_FILE), null);
const writeStudio = (studio) => writeJson(join(STUDIO_DIRECTORY, studio.id, META_FILE), studio);

const versionsOf = (directory) => {
  const versionsDirectory = join(directory, "versions");
  if (!existsSync(versionsDirectory)) return [];
  return readdirSync(versionsDirectory)
    .map((name) => Number(name.replace(/^v/, "")))
    .filter((number) => Number.isInteger(number) && number > 0)
    .sort((first, second) => first - second);
};

const FRAME_TITLE_MAX = 40;
const hashOf = (path) => createHash("sha1").update(readFileSync(path)).digest("hex");
const titleOf = (path) => {
  const title = readFileSync(path, "utf8").match(/<title>([^<]*)<\/title>/i)?.[1]?.trim() ?? "";
  return title.slice(0, FRAME_TITLE_MAX);
};

// The frames are whatever HTML the estudio's folder holds: a file Claude adds (a new variant, a split mockup) shows
// up on the canvas, and one it deletes leaves it once the estudio has had a round.
const framesOnDisk = (studio, directory) => {
  const files = existsSync(directory) ? readdirSync(directory).filter((name) => FRAME_FILE_PATTERN.test(name) && !name.includes("/")) : [];
  const baseWidth = studio.frames[0]?.width ?? WIDTHS[studio.config?.platform] ?? WIDTHS.web;
  const canDrop = Boolean(studio.rounds?.length || studio.importedFrom) && files.length > 0;
  const kept = studio.frames.filter((frame) => files.includes(frame.file) || !canDrop);
  const added = files
    .filter((file) => !kept.some((frame) => frame.file === file))
    .sort((first, second) => first.localeCompare(second, "es", { numeric: true }))
    .map((file) => ({ file, label: titleOf(join(directory, file)) || file.replace(/\.html$/, ""), width: file === "mockup.html" ? IMPORTED_WIDTH : baseWidth }));
  return [...kept, ...added];
};

const withFiles = (studio) => {
  const directory = join(STUDIO_DIRECTORY, studio.id);
  return {
    ...studio,
    frames: framesOnDisk(studio, directory).map((frame) => {
      const path = join(directory, frame.file);
      return { ...frame, ready: existsSync(path), updatedAt: existsSync(path) ? statSync(path).mtimeMs : null };
    }),
    versions: versionsOf(directory),
    rounds: studio.rounds ?? [],
    sessions: sessionsOf(studio),
  };
};

export const listStudios = (workspaceId) => {
  if (!existsSync(STUDIO_DIRECTORY)) return [];
  return readdirSync(STUDIO_DIRECTORY)
    .map((studioId) => readJson(join(STUDIO_DIRECTORY, studioId, META_FILE), null))
    .filter((studio) => studio && studio.workspaceId === workspaceId)
    .sort((first, second) => second.createdAt - first.createdAt)
    .slice(0, LIST_LIMIT)
    .map(withFiles);
};

export const getStudio = (studioId) => withFiles(readStudio(studioId));

export const updateStudio = (studioId, changes) => {
  const studio = readStudio(studioId);
  if (typeof changes.title === "string" && changes.title.trim()) studio.title = cleanText(changes.title, 120);
  if (Array.isArray(changes.favorites)) studio.favorites = changes.favorites.map(String).filter((file) => studio.frames.some((frame) => frame.file === file));
  writeStudio(studio);
  return withFiles(studio);
};

export const deleteStudio = (studioId) => rmSync(studioDirectory(studioId), { recursive: true, force: true });

// Every session the estudio has had (a new one can be started any time); sessionId is the one the chat uses now.
const sessionsOf = (studio) => studio.sessions ?? (studio.sessionId ? [{ id: studio.sessionId, startedAt: studio.createdAt }] : []);

export const linkStudioSession = (studioId, sessionId) => {
  const studio = readStudio(studioId);
  const sessions = sessionsOf(studio);
  if (studio.sessionId === sessionId && sessions.some((session) => session.id === sessionId)) return;
  studio.sessionId = sessionId;
  studio.sessions = sessions.some((session) => session.id === sessionId) ? sessions : [...sessions, { id: sessionId, startedAt: Date.now() }];
  writeStudio(studio);
};

// The chat switches to one of its sessions, or (null) waits to start a new one with the next message.
export const switchStudioSession = (studioId, sessionId) => {
  const studio = readStudio(studioId);
  const sessions = sessionsOf(studio);
  if (sessionId && !sessions.some((session) => session.id === sessionId)) throw new StudioError(404, "Esa sesión no es de este estudio");
  studio.sessions = sessions;
  studio.sessionId = sessionId || null;
  writeStudio(studio);
  return withFiles(studio);
};

// Every session any estudio has used, read again only when an estudio changed (its folder's mtime moves).
let sessionIdsCache = { stamp: "", ids: new Set() };
export const studioSessionIds = () => {
  if (!existsSync(STUDIO_DIRECTORY)) return new Set();
  const metas = readdirSync(STUDIO_DIRECTORY).map((studioId) => join(STUDIO_DIRECTORY, studioId, META_FILE)).filter((path) => existsSync(path));
  const stamp = metas.map((path) => statSync(path).mtimeMs).join("|");
  if (stamp === sessionIdsCache.stamp) return sessionIdsCache.ids;
  const ids = new Set();
  for (const path of metas) {
    const studio = readJson(path, null);
    for (const session of studio ? sessionsOf(studio) : []) ids.add(session.id);
  }
  sessionIdsCache = { stamp, ids };
  return ids;
};

export const studioDirectoryOf = (studioId) => studioDirectory(studioId);

export const studioAssetBase = (studioId) => readStudio(studioId)?.assetBase ?? null;

export const studioFile = (studioId, file) => {
  if (!FRAME_FILE_PATTERN.test(String(file))) throw new StudioError(400, "Archivo inválido");
  const path = normalize(join(studioDirectory(studioId), file));
  if (!existsSync(path)) throw new StudioError(404, "Ese archivo todavía no existe");
  return path;
};

// Copies the current frames into versions/vN before a change (or when saved by hand), with when and why, so the
// Estudio can list, compare and restore every round.
export const snapshotStudio = (studioId, note = "") => {
  const directory = studioDirectory(studioId);
  const studio = readStudio(studioId);
  const ready = studio.frames.filter((frame) => existsSync(join(directory, frame.file)));
  if (!ready.length) return null;
  const number = (versionsOf(directory).at(-1) ?? 0) + 1;
  const target = join(directory, "versions", `v${number}`);
  mkdirSync(target, { recursive: true });
  for (const frame of ready) copyFileSync(join(directory, frame.file), join(target, frame.file));
  studio.rounds = [...(studio.rounds ?? []), { version: number, savedAt: Date.now(), note: cleanText(note, 300) }];
  writeStudio(studio);
  return number;
};

// A round's version is only kept if the round changed something: the frames are copied aside before it starts and
// become versions/vN once it ends, only when a frame differs (or appeared, or went away). A "hola" leaves no version.
export const stageSnapshot = (studioId) => {
  const directory = studioDirectory(studioId);
  const studio = readStudio(studioId);
  const ready = framesOnDisk(studio, directory).filter((frame) => existsSync(join(directory, frame.file)));
  const pending = join(directory, "versions", `.pending-${randomUUID().slice(0, 8)}`);
  mkdirSync(pending, { recursive: true });
  const hashes = {};
  for (const frame of ready) {
    copyFileSync(join(directory, frame.file), join(pending, frame.file));
    hashes[frame.file] = hashOf(join(directory, frame.file));
  }
  return { pending, hashes };
};

export const settleSnapshot = (studioId, { pending, hashes }, note = "") => {
  const directory = studioDirectory(studioId);
  const studio = readStudio(studioId);
  const frames = framesOnDisk(studio, directory);
  const now = Object.fromEntries(frames.filter((frame) => existsSync(join(directory, frame.file))).map((frame) => [frame.file, hashOf(join(directory, frame.file))]));
  const files = new Set([...Object.keys(hashes), ...Object.keys(now)]);
  const didChange = [...files].some((file) => hashes[file] !== now[file]);
  studio.frames = frames.map(({ file, label, width }) => ({ file, label, width }));
  if (didChange && Object.keys(hashes).length) {
    const number = (versionsOf(directory).at(-1) ?? 0) + 1;
    renameSync(pending, join(directory, "versions", `v${number}`));
    studio.rounds = [...(studio.rounds ?? []), { version: number, savedAt: Date.now(), note: cleanText(note, 300) }];
  } else rmSync(pending, { recursive: true, force: true });
  writeStudio(studio);
  return didChange;
};

// Brings a version back as the current frames; what was current is saved first, so nothing is lost.
export const restoreStudioVersion = (studioId, version) => {
  const directory = studioDirectory(studioId);
  const number = Math.round(Number(version));
  const source = join(directory, "versions", `v${number}`);
  if (!Number.isInteger(number) || !existsSync(source)) throw new StudioError(404, "No existe esa versión");
  snapshotStudio(studioId, `Restaurada la versión ${number}`);
  for (const file of readdirSync(source)) if (FRAME_FILE_PATTERN.test(file)) copyFileSync(join(source, file), join(directory, file));
  return withFiles(readStudio(studioId));
};

const framesFor = ({ mode, variants, platform }) => {
  const width = WIDTHS[platform] ?? WIDTHS.web;
  if (mode === "estados") return STATES.map((label, index) => ({ file: `estado-${index + 1}.html`, label, width }));
  if (mode === "tamanos") return SIZES.map((size, index) => ({ file: `tamano-${index + 1}.html`, label: size.label, width: size.width }));
  return Array.from({ length: variants }, (_, index) => ({ file: `variante-${index + 1}.html`, label: `Variante ${index + 1}`, width }));
};

const cleanConfig = (config, palettes) => {
  const mode = ["variantes", "estados", "tamanos"].includes(config?.mode) ? config.mode : "variantes";
  const platform = Object.hasOwn(WIDTHS, config?.platform) ? config.platform : "web";
  const palette = config?.palette?.colors ? cleanPalette(config.palette) : (palettes.find((candidate) => candidate.id === config?.paletteId) ?? null);
  return {
    request: cleanText(config?.request, 4000),
    mode,
    variants: clampInt(config?.variants, VARIANTS_RANGE, 3),
    platform,
    palette: palette ? { name: palette.name, colors: palette.colors } : null,
    icons: config?.icons?.set ? { set: cleanText(config.icons.set, 40), style: cleanText(config.icons.style, 40) } : null,
    skills: (Array.isArray(config?.skills) ? config.skills : []).map((skill) => cleanText(skill, 80)).filter(Boolean).slice(0, 12),
    agent: cleanText(config?.agent, 80),
    references: (Array.isArray(config?.references) ? config.references : [])
      .slice(0, 6)
      .map((reference) => ({ id: cleanText(reference?.id, 80), app: cleanText(reference?.app, 80), title: cleanText(reference?.title, 160), thumbUrl: cleanText(reference?.thumbUrl, 500) }))
      .filter((reference) => reference.id),
  };
};

// What the designer needs from the session it came from, in a few lines (Haiku).
export const briefFromItems = async (items) => {
  const lines = items
    .filter((item) => item.kind === "text" && (item.role === "user" || item.role === "assistant") && item.text)
    .slice(-BRIEF_ITEMS)
    .map((item) => `${item.role === "user" ? "Usuario" : "Claude"}: ${item.text.slice(0, BRIEF_ITEM_CHARS)}`);
  const transcript = lines.join("\n\n").slice(-BRIEF_INPUT_CHARS);
  if (!transcript.trim()) return "";
  const prompt = [
    "Vas a pasarle contexto a un diseñador que hará mockups a partir de esta conversación entre un usuario y Claude.",
    "Resume SOLO lo que le sirve para diseñar: el proyecto y su stack, la pantalla o feature en juego, decisiones tomadas,",
    "restricciones, textos o datos reales mencionados y lo que el usuario rechazó. Máximo 15 líneas, en español, sin preámbulo.",
    `\nConversación:\n${transcript}`,
  ].join("\n");
  const abortController = new AbortController();
  const timer = setTimeout(() => abortController.abort(), BRIEF_TIMEOUT_MS);
  let brief = "";
  try {
    for await (const message of query({
      prompt,
      options: { model: BRIEF_MODEL, maxTurns: 1, tools: [], allowedTools: [], settingSources: [], persistSession: false, abortController, maxThinkingTokens: 0, env: { ...process.env, LENS_WORKSPACES: "1", ...profileEnv() } },
    })) {
      if (message.type === "result" && message.subtype === "success") brief = message.result ?? "";
    }
  } catch {
    brief = "";
  } finally {
    clearTimeout(timer);
  }
  return brief.trim();
};

const modeLine = (studio) => {
  const { mode, platform } = studio.config;
  if (mode === "estados") return `Un mismo diseño en ${studio.frames.length} estados (${STATES.join(", ")}), uno por archivo, a ${WIDTHS[platform]} px.`;
  if (mode === "tamanos") return "El mismo diseño a tres anchos (390, 768 y 1280 px), uno por archivo.";
  return `${studio.frames.length} direcciones de diseño distintas entre sí (no retoques de la misma), una por archivo, a ${WIDTHS[platform]} px de ancho.`;
};

const firstPrompt = (studio, directory) => {
  const { config } = studio;
  const hasRules = existsSync(DESIGN_RULES_FILE);
  return [
    "Eres el diseñador del Estudio de mockups de Lens. Esta sesión es solo para este mockup: no toques el código del proyecto.",
    studio.brief ? `\n## Contexto de la sesión de la que viene\n${studio.brief}` : "",
    `\n## Pedido\n${config.request}`,
    `\n## Qué armar\n${modeLine(studio)}`,
    "\n## Estilo",
    hasRules ? `- Lee ${DESIGN_RULES_FILE} con Read: son mis reglas de diseño y mandan sobre cualquier gusto genérico.` : "",
    config.skills.length ? `- Carga con la herramienta Skill y usa como criterio de calidad (por debajo de mis reglas): ${config.skills.join(", ")}.` : "",
    config.palette
      ? `- Paleta «${config.palette.name}». Declárala en :root con estos nombres y usa SOLO estas variables para el color:\n${config.palette.colors.map((color) => `  --${color.name}: ${color.value};`).join("\n")}`
      : "- Usa los tokens de color del proyecto (búscalos en su CSS); no inventes paleta.",
    config.icons
      ? `- Iconos: todos del set «${config.icons.set}» estilo «${config.icons.style}». Búscalos con mcp__mobbin-pro__search_icons y pega el SVG de mcp__mobbin-pro__get_icon con currentColor. Nada de emojis ni iconos dibujados a mano.`
      : "",
    config.references.length
      ? `- Referencias de Mobbin (inspiración, no copia). Míralas con mcp__mobbin-pro__get_screen (include_image): ${config.references.map((reference) => `${reference.id} (${reference.app}${reference.title ? ` · ${reference.title}` : ""})`).join(", ")}.`
      : "",
    config.agent ? `- Apóyate en el subagente «${config.agent}» si te sirve para esto.` : "",
    "- Textos y datos reales del proyecto, nada de lorem ipsum.",
    "\n## Entrega",
    `Escribe estos archivos en ${directory}:`,
    ...studio.frames.map((frame) => `- ${frame.file}: ${frame.label} (${frame.width} px de ancho)`),
    "Cada uno es un documento HTML completo y autocontenido: CSS en un <style>, sin JavaScript, sin imágenes externas (bloques o SVG inline); solo se permite un <link> a Google Fonts. Que el body ocupe exactamente ese ancho y que el alto sea el del contenido.",
    "Al terminar contéstame en pocas líneas qué dirección tomó cada archivo.",
    "\nDespués te voy a mandar cambios marcados sobre los archivos (el elemento y una nota). Edita esos archivos en el mismo lugar, sin renombrarlos.",
  ]
    .filter(Boolean)
    .join("\n");
};

export const createStudio = async ({ workspace, config, parentSessionId, parentItems }) => {
  const clean = cleanConfig(config, listPalettes());
  if (!clean.request) throw new StudioError(400, "Escribe qué mockup quieres");
  const id = `${Date.now().toString(36)}-${randomUUID().slice(0, 6)}`;
  const directory = join(STUDIO_DIRECTORY, id);
  mkdirSync(directory, { recursive: true });
  const studio = {
    id,
    workspaceId: workspace.id,
    title: clean.request.split("\n")[0].slice(0, 80),
    createdAt: Date.now(),
    parentSessionId: parentSessionId || null,
    sessionId: null,
    config: clean,
    frames: framesFor(clean),
    favorites: [],
    brief: parentItems?.length ? await briefFromItems(parentItems) : "",
  };
  writeStudio(studio);
  return { studio: withFiles(studio), prompt: firstPrompt(studio, directory) };
};

// A mockup made earlier with /mockup, brought into the Estudio: its page becomes the only frame and, on the first
// change, a session starts that knows where it came from. Opening the same mockup again reuses its estudio.
export const importMockup = ({ workspace, mockupId }) => {
  if (!STUDIO_ID_PATTERN.test(String(mockupId))) throw new StudioError(400, "Mockup inválido");
  const source = join(MOCKUPS_DIRECTORY, mockupId);
  if (!existsSync(join(source, "mockup.html"))) throw new StudioError(404, "No existe ese mockup");
  const existing = existsSync(STUDIO_DIRECTORY)
    ? readdirSync(STUDIO_DIRECTORY).map((studioId) => readJson(join(STUDIO_DIRECTORY, studioId, META_FILE), null)).find((studio) => studio?.importedFrom === mockupId && studio.workspaceId === workspace.id)
    : null;
  if (existing) return withFiles(existing);
  const meta = readJson(join(source, "meta.json"), {});
  const id = `${Date.now().toString(36)}-${randomUUID().slice(0, 6)}`;
  const directory = join(STUDIO_DIRECTORY, id);
  mkdirSync(directory, { recursive: true });
  copyFileSync(join(source, "mockup.html"), join(directory, "mockup.html"));
  const request = cleanText(meta.pedido, 4000) || mockupId;
  const studio = {
    id,
    workspaceId: workspace.id,
    title: request.split("\n")[0].slice(0, 80),
    createdAt: Date.now(),
    importedFrom: mockupId,
    assetBase: mockupAssetBase(mockupId),
    parentSessionId: null,
    sessionId: null,
    config: { ...cleanConfig({ request, mode: "variantes", variants: 1 }, []), palette: null },
    frames: [{ file: "mockup.html", label: "Mockup", width: IMPORTED_WIDTH }],
    favorites: [],
    brief: "",
  };
  writeStudio(studio);
  return withFiles(studio);
};

// The first message of a session that starts on an existing estudio (one brought from Hechos, or a new session for
// one already made): where its frames are and what it was about, before the changes themselves.
export const resumeIntro = (studioId) => {
  const directory = studioDirectory(studioId);
  const studio = readStudio(studioId);
  const source = studio.importedFrom ? join(MOCKUPS_DIRECTORY, studio.importedFrom) : null;
  return [
    "Eres el diseñador del Estudio de mockups de Lens. Esta sesión es solo para este mockup: no toques el código del proyecto.",
    `Los marcos están en ${directory}: ${studio.frames.map((frame) => `${frame.file} (${frame.label}, ${frame.width} px)`).join(", ")}. Ábrelos con Read antes de cambiar nada.`,
    source ? `Salió de ${source}${existsSync(join(source, "captura.webp")) ? " (ahí está también la captura de cómo estaba la pantalla: captura.webp)" : ""}.` : "",
    `Pedido original: ${studio.config.request}`,
    studio.brief ? `Contexto: ${studio.brief}` : "",
    studio.config.palette ? `Paleta «${studio.config.palette.name}»: ${studio.config.palette.colors.map((color) => `--${color.name}: ${color.value}`).join("; ")}.` : "",
    studio.config.icons ? `Iconos: set «${studio.config.icons.set}» estilo «${studio.config.icons.style}» (mcp__mobbin-pro__search_icons / get_icon).` : "",
    existsSync(DESIGN_RULES_FILE) ? `Lee ${DESIGN_RULES_FILE} con Read: son mis reglas de diseño.` : "",
    "Edita esos archivos en su lugar, sin renombrarlos, y que sigan siendo HTML autocontenido (CSS en <style>, sin JavaScript).",
    "",
  ]
    .filter((line, index, lines) => line || index === lines.length - 1)
    .join("\n");
};

const roundSkills = (skills) => (Array.isArray(skills) ? skills : []).map((skill) => cleanText(skill, 80)).filter(Boolean).slice(0, 12);

// The pins and the note become one message for the child session.
export const changesPrompt = (studioId, { text, pins, skills, agent }) => {
  const directory = studioDirectory(studioId);
  const studio = readStudio(studioId);
  const cleanPins = (Array.isArray(pins) ? pins : [])
    .filter((pin) => studio.frames.some((frame) => frame.file === pin?.file) && cleanText(pin?.note, 1000))
    .slice(0, 40);
  const note = cleanText(text, 6000);
  if (!cleanPins.length && !note) throw new StudioError(400, "Escribe algo o marca un elemento");
  return [
    cleanPins.length ? "Cambios marcados en el Estudio:" : "",
    ...cleanPins.map((pin, index) => {
      const label = studio.frames.find((frame) => frame.file === pin.file)?.label ?? pin.file;
      const target = [pin.selector ? `\`${cleanText(pin.selector, 300)}\`` : "", pin.text ? `«${cleanText(pin.text, 160)}»` : ""].filter(Boolean).join(" ");
      return `${index + 1}. ${pin.file} (${label})${target ? ` — ${target}` : ""}: ${cleanText(pin.note, 1000)}`;
    }),
    note,
    roundSkills(skills).length ? `\nPara esta ronda carga con la herramienta Skill: ${roundSkills(skills).join(", ")}.` : "",
    cleanText(agent, 80) ? `Apóyate en el subagente «${cleanText(agent, 80)}» para esta ronda.` : "",
    `\nLos archivos están en ${directory}. Edítalos en su lugar, con las mismas reglas, paleta e iconos. Para referencias e iconos tienes mcp__mobbin-pro__* (search_screens, get_screen, search_icons, get_icon).`,
  ]
    .filter(Boolean)
    .join("\n");
};

export const implementPrompt = (studioId, file) => {
  const path = studioFile(studioId, file);
  const studio = readStudio(studioId);
  return [
    `Implementa en el código real este mockup aprobado del Estudio: ${path} (ábrelo con Read).`,
    `Pedido original: ${studio.config.request}`,
    studio.brief ? `Contexto: ${studio.brief}` : "",
    "\nSigue el diseño con los componentes, tokens y estilos del proyecto (nada de copiar su CSS suelto). Cuando termines, dime qué archivos tocaste.",
  ]
    .filter(Boolean)
    .join("\n");
};
