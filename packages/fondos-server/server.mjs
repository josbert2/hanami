// Servidor de fondos (localhost:4395): todas las imágenes de fondo en un solo lugar, aparte de Workspaces.
// - GET /             galería para verlas, por grupo
// - GET /api/fondos   la lista en JSON (la leen el login y la bienvenida de Workspaces)
// - GET /<grupo>/<archivo>  la imagen o el video
// Cada subcarpeta de FONDOS_DIRECTORY es un grupo: suelta una imagen ahí y aparece, sin reiniciar nada.
import { createReadStream, existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { homedir } from "node:os";
import { extname, join } from "node:path";

const PORT = Number(process.env.FONDOS_PORT) || 4395;
const FONDOS_DIRECTORY = process.env.FONDOS_DIR || join(homedir(), ".local", "share", "lens-workspaces", "fondos-bg");
const TYPES = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", avif: "image/avif", mp4: "video/mp4", webm: "video/webm" };
const VIDEO_TYPES = new Set(["mp4", "webm"]);
const GROUP_ORDER = ["halftone", "login", "escenas", "tuyos"];
const LABELS = { "aside-hero": "Nubes animadas" };

const extensionOf = (name) => extname(name).slice(1).toLowerCase();
const baseOf = (name) => name.replace(/\.[^.]+$/, "");
const titleOf = (name) => {
  const words = LABELS[baseOf(name)] ?? baseOf(name).replace(/^aside-/, "").replace(/[-_]+/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
};
const listFolder = (folder) => {
  try {
    return readdirSync(folder).filter((name) => TYPES[extensionOf(name)]).sort((a, b) => a.localeCompare(b, "es", { numeric: true }));
  } catch {
    return [];
  }
};
const groupsOnDisk = () => {
  mkdirSync(join(FONDOS_DIRECTORY, "tuyos"), { recursive: true });
  return readdirSync(FONDOS_DIRECTORY)
    .filter((name) => !name.startsWith(".") && statSync(join(FONDOS_DIRECTORY, name)).isDirectory())
    .sort((a, b) => (GROUP_ORDER.indexOf(a) + 1 || 99) - (GROUP_ORDER.indexOf(b) + 1 || 99) || a.localeCompare(b));
};

// Un fondo por archivo; la miniatura «x-mini.webp» y el póster de un video («x.jpg» junto a «x.mp4») van con su fondo.
const fondosOf = (group, origin) => {
  const all = listFolder(join(FONDOS_DIRECTORY, group));
  const urlOf = (name) => `${origin}/${encodeURIComponent(group)}/${encodeURIComponent(name)}`;
  const names = all.filter((name) => !/-mini\.\w+$/.test(name));
  const videoBases = new Set(names.filter((name) => VIDEO_TYPES.has(extensionOf(name))).map(baseOf));
  return names.flatMap((name) => {
    const isVideo = VIDEO_TYPES.has(extensionOf(name));
    if (!isVideo && videoBases.has(baseOf(name))) return [];
    const poster = isVideo ? all.find((other) => other !== name && baseOf(other) === baseOf(name)) : null;
    const mini = all.find((other) => baseOf(other) === `${baseOf(name)}-mini`);
    return [{
      id: `${group}/${baseOf(name)}`,
      group,
      label: titleOf(name),
      ...(isVideo ? { video: urlOf(name), ...(poster ? { image: urlOf(poster) } : {}) } : { image: urlOf(name) }),
      ...(mini ? { thumb: urlOf(mini) } : {}),
    }];
  });
};
const listFondos = (origin) => {
  const groups = groupsOnDisk();
  return { fondos: groups.flatMap((group) => fondosOf(group, origin)), groups: groups.map((group) => ({ group, label: group.charAt(0).toUpperCase() + group.slice(1) })), folder: FONDOS_DIRECTORY };
};

const escapeHtml = (text) => String(text).replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char]);
const galleryPage = (origin) => {
  const { fondos, groups } = listFondos(origin);
  const sections = groups.map(({ group, label }) => {
    const items = fondos.filter((fondo) => fondo.group === group);
    const cards = items.map((fondo) => {
      const media = fondo.video && !fondo.image ? `<video src="${fondo.video}" muted loop autoplay playsinline></video>` : `<img src="${fondo.thumb ?? fondo.image}" alt="" loading="lazy">`;
      return `<a class="card" href="${fondo.video ?? fondo.image}" target="_blank" rel="noreferrer">${media}<span>${escapeHtml(fondo.label)}${fondo.video ? " · video" : ""}</span></a>`;
    }).join("");
    return `<section><h2>${escapeHtml(label)} <small>${items.length}</small></h2>${cards ? `<div class="grid">${cards}</div>` : `<p class="empty">Vacío. Suelta imágenes en <code>${escapeHtml(join(FONDOS_DIRECTORY, group))}</code></p>`}</section>`;
  }).join("");
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Fondos</title><style>
:root{color-scheme:dark;--bg:#141416;--card:#1c1c1f;--border:rgb(255 255 255/.08);--ink:#ececee;--dim:#8b8b93}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.5 system-ui,sans-serif;padding:32px}
header{display:flex;align-items:baseline;gap:12px;margin-bottom:24px}h1{margin:0;font-size:22px;font-weight:600}header p{margin:0;color:var(--dim)}
h2{font-size:15px;font-weight:600;margin:28px 0 12px}h2 small{color:var(--dim);font-weight:400;margin-left:6px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px}
.card{display:block;background:var(--card);border:1px solid var(--border);border-radius:16px;overflow:hidden;color:inherit;text-decoration:none}
.card img,.card video{display:block;width:100%;aspect-ratio:16/10;object-fit:cover;background:#000}
.card span{display:block;padding:8px 12px;color:var(--dim);font-size:13px}.card:hover span{color:var(--ink)}
.empty{color:var(--dim)}code{font-size:12px}
</style></head><body><header><h1>Fondos</h1><p>${fondos.length} en total · carpeta <code>${escapeHtml(FONDOS_DIRECTORY)}</code> · <a href="/api/fondos" style="color:var(--dim)">JSON</a></p></header>${sections}</body></html>`;
};

createServer((request, response) => {
  const url = new URL(request.url ?? "/", `http://localhost:${PORT}`);
  const origin = `http://${request.headers.host ?? `localhost:${PORT}`}`;
  response.setHeader("Access-Control-Allow-Origin", "*");
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405).end();
    return;
  }
  if (url.pathname === "/") {
    response.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" }).end(galleryPage(origin));
    return;
  }
  if (url.pathname === "/api/fondos") {
    response.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-cache" }).end(JSON.stringify(listFondos(origin)));
    return;
  }
  const [group, name, extra] = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);
  const file = group && name && !extra && !group.startsWith(".") && !name.startsWith(".") && TYPES[extensionOf(name)] ? join(FONDOS_DIRECTORY, group, name) : null;
  if (!file || !existsSync(file)) {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("No existe ese fondo");
    return;
  }
  response.writeHead(200, { "Content-Type": TYPES[extensionOf(name)], "Content-Length": statSync(file).size, "Cache-Control": "max-age=3600" });
  createReadStream(file).pipe(response);
}).listen(PORT, "127.0.0.1", () => console.log(`Fondos en http://localhost:${PORT} (${FONDOS_DIRECTORY})`));
