// Pestañas guardadas: Chrome tabs you close without losing them. A pasted URL is stored right away, then its page
// is read (title, description, preview image, favicon) and a quick Claude call says what it is for, with a
// category and a few tags. Saved in ~/.config/react-scan-lens/tabs.json, mirrored to MySQL (ws_tabs) like the rest.
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { checkTabUrl, tabUrlKey } from "./ui/tab-url.js";

const CONFIG_DIRECTORY = join(homedir(), ".config", "react-scan-lens");
const TABS_FILE = join(CONFIG_DIRECTORY, "tabs.json");
const PAGE_TIMEOUT_MS = 8000;
const PAGE_MAX_BYTES = 600_000;
export const TAB_CATEGORIES = ["Trabajo", "Diseño", "Desarrollo", "Leer después", "Video", "Música", "Compras", "Herramientas", "Personal", "Otros"];
export const VIDEO_LABELS = ["Música", "Tutorial", "Podcast", "Charla", "Noticias", "Entretenimiento", "Otro"];

const readTabs = () => {
  try {
    const parsed = JSON.parse(readFileSync(TABS_FILE, "utf8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};
const writeTabs = (tabs) => {
  mkdirSync(CONFIG_DIRECTORY, { recursive: true });
  const temporary = `${TABS_FILE}.${process.pid}.tmp`;
  writeFileSync(temporary, `${JSON.stringify(tabs, null, 2)}\n`);
  renameSync(temporary, TABS_FILE);
};
const updateTab = (id, changes) => {
  const tabs = readTabs();
  const index = tabs.findIndex((tab) => tab.id === id);
  if (index === -1) return null;
  tabs[index] = { ...tabs[index], ...changes, updatedAt: Date.now() };
  writeTabs(tabs);
  return tabs[index];
};

const decodeEntities = (text) =>
  String(text ?? "")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/\s+/g, " ")
    .trim();
const metaContent = (html, names) => {
  for (const name of names) {
    const match =
      html.match(new RegExp(`<meta[^>]+(?:name|property)=["']${name}["'][^>]*content=["']([^"']*)["']`, "i")) ??
      html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:name|property)=["']${name}["']`, "i"));
    if (match?.[1]) return decodeEntities(match[1]);
  }
  return "";
};
const absolute = (value, base) => {
  try {
    return value ? new URL(value, base).toString() : "";
  } catch {
    return "";
  }
};

// What the page says about itself. A page that can't be read still keeps its link and its domain as the title.
const OEMBED_ENDPOINTS = [
  [/(^|\.)youtube\.com$|(^|\.)youtu\.be$/, (url) => `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`],
  [/(^|\.)vimeo\.com$/, (url) => `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(url)}`],
];
export const readPage = async (url) => {
  const host = new URL(url).hostname.replace(/^www\./, "");
  const fallback = { title: host, description: "", image: "", favicon: `https://www.google.com/s2/favicons?domain=${host}&sz=64`, siteName: host };
  // Video sites hide their titles behind scripts or consent pages; their oEmbed says it plainly.
  const oembed = OEMBED_ENDPOINTS.find(([pattern]) => pattern.test(host));
  if (oembed) {
    const embed = await fetch(oembed[1](url), { signal: AbortSignal.timeout(PAGE_TIMEOUT_MS) }).then((response) => (response.ok ? response.json() : null)).catch(() => null);
    if (embed?.title) return { ...fallback, title: embed.title, description: embed.author_name ? `Video de ${embed.author_name}` : "", image: embed.thumbnail_url ?? "", siteName: embed.provider_name ?? host };
  }
  try {
    const response = await fetch(url, {
      redirect: "follow",
      signal: AbortSignal.timeout(PAGE_TIMEOUT_MS),
      headers: { "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36", "Accept-Language": "es,en;q=0.8" },
    });
    if (!/html/i.test(response.headers.get("content-type") ?? "")) return fallback;
    const reader = response.body.getReader();
    let html = "";
    const decoder = new TextDecoder();
    while (html.length < PAGE_MAX_BYTES) {
      const { done, value } = await reader.read();
      if (done) break;
      html += decoder.decode(value, { stream: true });
      if (/<\/head>/i.test(html)) break;
    }
    reader.cancel().catch(() => {});
    const finalUrl = response.url || url;
    const iconHref = html.match(/<link[^>]+rel=["'][^"']*icon[^"']*["'][^>]*href=["']([^"']+)["']/i)?.[1] ?? html.match(/<link[^>]+href=["']([^"']+)["'][^>]*rel=["'][^"']*icon[^"']*["']/i)?.[1];
    return {
      title: metaContent(html, ["og:title", "twitter:title"]) || decodeEntities(html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1]) || fallback.title,
      description: metaContent(html, ["description", "og:description", "twitter:description"]).slice(0, 400),
      image: absolute(metaContent(html, ["og:image", "twitter:image"]), finalUrl),
      favicon: absolute(iconHref, finalUrl) || fallback.favicon,
      siteName: metaContent(html, ["og:site_name"]) || host,
    };
  } catch {
    return fallback;
  }
};

const parseJsonReply = (text) => {
  const match = String(text ?? "").match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
};

export const listTabs = () => readTabs().sort((first, second) => second.createdAt - first.createdAt);

export const deleteTab = (id) => writeTabs(readTabs().filter((tab) => tab.id !== id));

export const editTab = (id, input) => {
  const changes = {};
  if (input.category !== undefined) changes.category = String(input.category).trim().slice(0, 40) || "Otros";
  if (input.purpose !== undefined) changes.purpose = String(input.purpose).trim().slice(0, 300);
  if (Array.isArray(input.tags)) changes.tags = input.tags.map((tag) => String(tag).trim().toLowerCase()).filter(Boolean).slice(0, 6);
  return updateTab(id, changes);
};

// What you checked yourself before saving (title, description, category, tags), plus the page's own image and icon.
const reviewedFields = (item) => {
  const text = (value, max) => String(value ?? "").trim().slice(0, max);
  const fields = {};
  for (const [key, max] of [["title", 300], ["description", 400], ["purpose", 300], ["image", 2048], ["favicon", 2048], ["siteName", 120]]) if (item[key] !== undefined) fields[key] = text(item[key], max);
  fields.category = text(item.category, 40) || "Otros";
  if (Array.isArray(item.tags)) fields.tags = item.tags.map((tag) => String(tag).trim().toLowerCase()).filter(Boolean).slice(0, 6);
  return fields;
};

// Saves each new URL at once (as "leyendo"), then fills it in the background; onChange fires after each step.
// Every link is checked first: the bad ones come back with why, and the ones already saved are not added twice.
export const addTabs = (rawUrls, { ask, onChange }) => {
  const existing = readTabs();
  const known = new Map(existing.map((tab) => [tabUrlKey(tab.url), tab]));
  const urls = [];
  const invalid = [];
  const duplicates = [];
  const reviewed = new Map();
  for (const item of rawUrls) {
    if (item && typeof item === "object" && item.url) reviewed.set(String(item.url).trim(), item);
  }
  for (const raw of rawUrls.map((value) => String((value && typeof value === "object" ? value.url : value) ?? "").trim()).filter(Boolean)) {
    const check = checkTabUrl(raw);
    if (!check.ok) {
      invalid.push({ text: raw.slice(0, 200), reason: check.reason });
      continue;
    }
    const saved = known.get(tabUrlKey(check.url));
    if (saved) {
      if (!duplicates.some((duplicate) => duplicate.id === saved.id)) duplicates.push({ id: saved.id, url: saved.url, title: saved.title });
      continue;
    }
    known.set(tabUrlKey(check.url), { id: "", url: check.url, title: "" });
    urls.push(check.url);
    if (reviewed.has(raw)) reviewed.set(check.url, reviewed.get(raw));
  }
  const now = Date.now();
  const created = urls.map((url, index) => {
    const base = { id: randomUUID().slice(0, 8), url, title: new URL(url).hostname.replace(/^www\./, ""), description: "", image: "", favicon: "", siteName: "", purpose: "", category: "", tags: [], state: "leyendo", createdAt: now + index, updatedAt: now };
    const item = reviewed.get(url);
    return item ? { ...base, ...reviewedFields(item), state: "listo" } : base;
  });
  if (created.length) writeTabs([...existing, ...created]);
  for (const tab of created) if (tab.state === "leyendo") void enrichTab(tab, { ask, onChange });
  return { created, duplicates, invalid };
};

// What Haiku says the page is for, with its category and tags; null when it can't answer.
const suggestFor = async (url, page, ask) => {
  const categories = [...new Set([...TAB_CATEGORIES, ...readTabs().map((candidate) => candidate.category).filter(Boolean)])];
  const reply = await ask(
    `Guardé esta pestaña del navegador para no tenerla abierta. Dime para qué la guardé y clasifícala.\n\nURL: ${url}\nTítulo: ${page.title}\nSitio: ${page.siteName}\nDescripción: ${page.description || "(sin descripción)"}\n\nResponde SOLO un JSON: {"purpose": "una frase en español neutro, máx. 120 caracteres, qué es y para qué sirve", "category": "una de: ${categories.join(", ")} (o una nueva corta si ninguna encaja)", "tags": ["2 o 3 etiquetas cortas en minúscula"]}`,
  ).catch(() => "");
  const parsed = parseJsonReply(reply);
  if (!parsed) return null;
  return {
    purpose: String(parsed.purpose ?? "").slice(0, 300),
    category: String(parsed.category ?? "").trim().slice(0, 40) || "Otros",
    tags: Array.isArray(parsed.tags) ? parsed.tags.map((tag) => String(tag).toLowerCase().trim()).filter(Boolean).slice(0, 4) : [],
  };
};

const enrichTab = async (tab, { ask, onChange }) => {
  const page = await readPage(tab.url);
  updateTab(tab.id, { ...page, state: "pensando" });
  onChange?.();
  const suggestion = await suggestFor(tab.url, page, ask);
  updateTab(tab.id, suggestion ? { ...suggestion, state: "listo" } : { purpose: "", category: "Otros", tags: [], state: "sin-ia" });
  onChange?.();
};

// Before saving (the extension's «Estás por añadir esta web»): what the page says, what Haiku suggests and whether
// it is already saved. Nothing is written.
export const previewTab = async (raw, { ask }) => {
  const check = checkTabUrl(raw);
  if (!check.ok) return { ok: false, reason: check.reason };
  const duplicate = readTabs().find((tab) => tabUrlKey(tab.url) === tabUrlKey(check.url));
  const page = await readPage(check.url);
  const suggestion = duplicate ? null : await suggestFor(check.url, page, ask);
  const categories = [...new Set([...TAB_CATEGORIES, ...readTabs().map((candidate) => candidate.category).filter(Boolean)])];
  return { ok: true, url: check.url, page, suggestion, categories, duplicate: duplicate ? { id: duplicate.id, title: duplicate.title, category: duplicate.category } : null };
};

// Ocio videos: what kind of video it is, from its title and channel (YouTube/Vimeo oEmbed when there is one).
export const classifyVideo = async ({ url, title, author }, { ask }) => {
  let videoTitle = String(title ?? "").trim();
  let videoAuthor = String(author ?? "").trim();
  if (!videoTitle && /youtube\.com|youtu\.be|vimeo\.com/.test(String(url))) {
    const endpoint = /vimeo/.test(url) ? `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(url)}` : `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`;
    const embed = await fetch(endpoint, { signal: AbortSignal.timeout(PAGE_TIMEOUT_MS) }).then((response) => (response.ok ? response.json() : null)).catch(() => null);
    videoTitle = embed?.title ?? "";
    videoAuthor = embed?.author_name ?? "";
  }
  if (!videoTitle) return { title: "", author: "", label: "Otro" };
  const reply = await ask(`Clasifica este video con UNA etiqueta de: ${VIDEO_LABELS.join(", ")}.\nTítulo: ${videoTitle}\nCanal: ${videoAuthor || "(desconocido)"}\nResponde SOLO un JSON: {"label": "..."}`).catch(() => "");
  const label = VIDEO_LABELS.find((candidate) => candidate.toLowerCase() === String(parseJsonReply(reply)?.label ?? "").toLowerCase()) ?? "Otro";
  return { title: videoTitle, author: videoAuthor, label };
};
