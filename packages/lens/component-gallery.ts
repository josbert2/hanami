import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { homedir } from "node:os";
import { join } from "node:path";
import type { Plugin } from "vite";

interface SavedComponent {
  id: string;
  titulo: string;
  categoria: string;
  notas: string;
  componente: string;
  fuente: string;
  selector: string;
  pagina: string;
  ancho: number;
  alto: number;
  creado: string;
}

interface SaveRequest extends Partial<SavedComponent> {
  html?: string;
  captura?: string;
}

export const COMPONENT_GALLERY_PATH = "/__react-scan/componentes";
export const COMPONENT_SAVE_PATH = "/__react-scan/componente";
export const COMPONENT_DELETE_PATH = "/__react-scan/componente-borrar";

const COMPONENTS_DIR = join(homedir(), ".cache", "agentation", "componentes");
const RECORD_FILE_NAME = "meta.json";
const HTML_FILE_NAME = "componente.html";
const CAPTURE_FILE_NAME = "captura.webp";
const ITEM_ID_PATTERN = /^[a-z0-9-]+$/;
const MAX_BODY_BYTES = 40 * 1024 * 1024;
const TEXT_MAX_CHARS = 120;
const NOTES_MAX_CHARS = 2000;
const UNCATEGORIZED = "Sin categoría";

const readBody = (request: IncomingMessage) =>
  new Promise<string>((resolve, reject) => {
    const chunks: Array<Buffer> = [];
    let totalBytes = 0;
    request.on("data", (chunk: Buffer) => {
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        reject(new Error("El componente es demasiado grande"));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    request.on("error", reject);
  });

const sendJson = (response: ServerResponse, statusCode: number, payload: unknown) => {
  response.statusCode = statusCode;
  response.setHeader("content-type", "application/json");
  response.end(JSON.stringify(payload));
};

const cleanText = (text: unknown, maxChars = TEXT_MAX_CHARS) =>
  typeof text === "string" ? text.trim().slice(0, maxChars) : "";

const readRecord = (componentId: string): SavedComponent | null => {
  try {
    return JSON.parse(readFileSync(join(COMPONENTS_DIR, componentId, RECORD_FILE_NAME), "utf8"));
  } catch {
    return null;
  }
};

const listComponents = () =>
  (existsSync(COMPONENTS_DIR) ? readdirSync(COMPONENTS_DIR) : [])
    .filter((entryName) => ITEM_ID_PATTERN.test(entryName))
    .map(readRecord)
    .filter((record): record is SavedComponent => Boolean(record))
    .sort((first, second) => second.creado.localeCompare(first.creado));

export const buildGalleryInstructions = (pageUrl: string | undefined) => {
  const pageOrigin = (() => {
    try {
      return new URL(pageUrl ?? "").origin;
    } catch {
      return "";
    }
  })();
  const components = listComponents().filter((record) => {
    if (!pageOrigin) return true;
    try {
      return new URL(record.pagina).origin === pageOrigin;
    } catch {
      return false;
    }
  });
  if (!components.length) return "";
  return [
    "# Galería de componentes del usuario",
    "Piezas que el usuario guardó de esta app. Si el mockup necesita algo parecido, reutilízalas o toma su estilo. Lee el HTML con Read cuando te sirva.",
    ...components
      .slice(0, 40)
      .map(
        (record) =>
          `- [${record.categoria}] ${record.titulo}${record.componente ? ` (<${record.componente}>)` : ""} · ${join(COMPONENTS_DIR, record.id, HTML_FILE_NAME)}`,
      ),
  ].join("\n");
};

export const listCategories = () =>
  Array.from(new Set(listComponents().map((record) => record.categoria || UNCATEGORIZED))).sort(
    (first, second) => first.localeCompare(second),
  );

const createId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

const saveComponent = (saveRequest: SaveRequest) => {
  if (!saveRequest.html) throw new Error("Falta el HTML del componente");
  const componentId = createId();
  const componentDir = join(COMPONENTS_DIR, componentId);
  mkdirSync(componentDir, { recursive: true });
  writeFileSync(join(componentDir, HTML_FILE_NAME), saveRequest.html);
  const captureBase64 = /^data:image\/[a-z]+;base64,(.+)$/.exec(saveRequest.captura ?? "")?.[1];
  if (captureBase64) writeFileSync(join(componentDir, CAPTURE_FILE_NAME), Buffer.from(captureBase64, "base64"));
  const record: SavedComponent = {
    id: componentId,
    titulo: cleanText(saveRequest.titulo) || cleanText(saveRequest.componente) || "Componente",
    categoria: cleanText(saveRequest.categoria) || UNCATEGORIZED,
    notas: cleanText(saveRequest.notas, NOTES_MAX_CHARS),
    componente: cleanText(saveRequest.componente),
    fuente: cleanText(saveRequest.fuente, 400),
    selector: cleanText(saveRequest.selector, 400),
    pagina: cleanText(saveRequest.pagina, 400),
    ancho: Math.round(Number(saveRequest.ancho) || 0),
    alto: Math.round(Number(saveRequest.alto) || 0),
    creado: new Date().toISOString(),
  };
  writeFileSync(join(componentDir, RECORD_FILE_NAME), `${JSON.stringify(record, null, 2)}\n`);
  return record;
};

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

const renderCard = (record: SavedComponent) => {
  const hasCapture = existsSync(join(COMPONENTS_DIR, record.id, CAPTURE_FILE_NAME));
  const componentUrl = `${COMPONENT_GALLERY_PATH}/${record.id}`;
  const preview = hasCapture
    ? `<img src="${componentUrl}/${CAPTURE_FILE_NAME}" alt="" loading="lazy" />`
    : `<iframe src="${componentUrl}" loading="lazy" tabindex="-1" sandbox="" title="${escapeHtml(record.titulo)}"></iframe>`;
  const searchText = [record.titulo, record.categoria, record.componente, record.notas, record.pagina]
    .join(" ")
    .toLowerCase();
  const createdAt = new Date(record.creado).toLocaleString("es", { dateStyle: "medium", timeStyle: "short" });
  return `<article class="card" data-category="${escapeHtml(record.categoria)}" data-search="${escapeHtml(searchText)}">
  <a class="thumb" href="${componentUrl}" target="_blank" rel="noopener">${preview}</a>
  <div class="body">
    <div class="meta"><span class="pill">${escapeHtml(record.categoria)}</span>${record.ancho ? `<span>${record.ancho}×${record.alto}</span>` : ""}<time>${escapeHtml(createdAt)}</time></div>
    <p class="title">${escapeHtml(record.titulo)}</p>
    ${record.componente ? `<p class="sub">&lt;${escapeHtml(record.componente)}&gt;${record.fuente ? ` · ${escapeHtml(record.fuente)}` : ""}</p>` : ""}
    ${record.notas ? `<p class="notes">${escapeHtml(record.notas)}</p>` : ""}
    <div class="actions">
      <a class="primary" href="${componentUrl}" target="_blank" rel="noopener">Abrir</a>
      <button type="button" data-copy-html="${componentUrl}">Copiar HTML</button>
      <a href="${componentUrl}" download="${escapeHtml(record.titulo.replace(/[^\p{L}\p{N}-]+/gu, "-").toLowerCase() || record.id)}.html">Descargar</a>
      <button type="button" class="danger" data-delete-id="${record.id}">Borrar</button>
    </div>
  </div>
</article>`;
};

const renderGallery = (activeCategory: string | null) => {
  const components = listComponents();
  const categories = listCategories();
  const categoryLink = (category: string | null, label: string) => {
    const count = category ? components.filter((record) => record.categoria === category).length : components.length;
    const href = category ? `${COMPONENT_GALLERY_PATH}?categoria=${encodeURIComponent(category)}` : COMPONENT_GALLERY_PATH;
    return `<a href="${escapeHtml(href)}"${category === activeCategory ? ' aria-current="page"' : ""}>${escapeHtml(label)} <span>${count}</span></a>`;
  };
  const visibleComponents = activeCategory
    ? components.filter((record) => record.categoria === activeCategory)
    : components;
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Componentes</title>
<style>
:root{--bg:#0a0a0a;--card:#121212;--border:#222;--text:#f2f2f2;--muted:#8a8a8a;--accent:#8e61e3;--soft:#cdb8ff}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font:14px/1.5 ui-sans-serif,system-ui,sans-serif}
main{max-width:1280px;margin:0 auto;padding:40px 16px}
header{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:16px;margin-bottom:20px}
h1{margin:0 0 4px;font-size:24px}
.lead{margin:0;color:var(--muted)}
input[type=search]{width:min(320px,100%);min-height:38px;padding:0 12px;border:1px solid var(--border);border-radius:10px;background:#121212;color:var(--text);font:inherit;outline:none}
input[type=search]:focus{border-color:var(--accent)}
.filters{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 24px}
.filters a{display:inline-flex;align-items:center;gap:6px;min-height:36px;padding:0 12px;border:1px solid var(--border);border-radius:999px;color:var(--muted);text-decoration:none;font-size:13px}
.filters a:hover{color:var(--text);border-color:#3a3a3a}
.filters a[aria-current="page"]{background:rgba(142,97,227,.18);border-color:rgba(142,97,227,.5);color:var(--soft)}
.filters a span{font-size:11px;opacity:.75}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:16px}
.card{display:flex;flex-direction:column;background:var(--card);border:1px solid var(--border);border-radius:14px;overflow:hidden}
.card[hidden]{display:none}
.thumb{position:relative;display:flex;align-items:center;justify-content:center;height:200px;padding:16px;overflow:hidden;border-bottom:1px solid var(--border);background:repeating-conic-gradient(#161616 0 25%,#121212 0 50%) 0 0/16px 16px}
.thumb img{max-width:100%;max-height:100%;object-fit:contain;border-radius:6px}
.thumb iframe{position:absolute;inset:0;width:100%;height:100%;border:0;pointer-events:none;background:#fff}
.body{display:flex;flex-direction:column;gap:6px;padding:12px 14px 14px}
.meta{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--muted)}
.meta time{margin-left:auto}
.pill{padding:1px 8px;border-radius:999px;font-weight:600;background:rgba(142,97,227,.15);color:var(--soft)}
.title{margin:0;font-weight:600}
.sub{margin:0;font:12px/1.4 ui-monospace,monospace;color:var(--muted);word-break:break-all}
.notes{margin:0;font-size:13px;color:#bbb}
.actions{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
.actions a,.actions button{min-height:32px;padding:0 10px;border:1px solid var(--border);border-radius:8px;background:transparent;color:var(--text);text-decoration:none;font:13px/30px ui-sans-serif,system-ui,sans-serif;cursor:pointer}
.actions a:hover,.actions button:hover{border-color:#3a3a3a}
.actions .primary{background:var(--accent);border-color:var(--accent);color:#fff}
.actions .danger{margin-left:auto;color:#f87171}
.none{padding:48px;border:1px dashed var(--border);border-radius:14px;text-align:center;color:var(--muted)}
</style>
</head>
<body>
<main>
<header>
  <div><h1>${activeCategory ? escapeHtml(activeCategory) : "Componentes"}</h1><p class="lead">Lo que guardaste desde el editor de react-scan, por categoría.</p></div>
  <input type="search" placeholder="Buscar por título, categoría o componente" aria-label="Buscar componentes" />
</header>
<nav class="filters" aria-label="Filtrar por categoría">
${categoryLink(null, "Todas")}
${categories.map((category) => categoryLink(category, category)).join("\n")}
</nav>
${visibleComponents.length ? `<div class="grid">${visibleComponents.map(renderCard).join("\n")}</div>` : `<div class="none">Todavía no guardaste componentes. En el editor de react-scan, selecciona un elemento y toca Guardar.</div>`}
</main>
<script>
const searchInput = document.querySelector("input[type=search]");
searchInput.addEventListener("input", () => {
  const query = searchInput.value.trim().toLowerCase();
  for (const card of document.querySelectorAll(".card")) card.hidden = Boolean(query) && !card.dataset.search.includes(query);
});
document.addEventListener("click", async (event) => {
  const deleteButton = event.target.closest("[data-delete-id]");
  if (deleteButton) {
    if (!confirm("¿Borrar este componente de la galería? No se puede deshacer.")) return;
    const response = await fetch("${COMPONENT_DELETE_PATH}", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: deleteButton.dataset.deleteId }) });
    if (response.ok) deleteButton.closest(".card").remove();
    else deleteButton.textContent = "No se pudo borrar";
    return;
  }
  const copyButton = event.target.closest("[data-copy-html]");
  if (!copyButton) return;
  const html = await (await fetch(copyButton.dataset.copyHtml)).text();
  const body = /<body[^>]*>([\\s\\S]*)<\\/body>/i.exec(html)?.[1]?.trim() ?? html;
  await navigator.clipboard.writeText(body);
  copyButton.textContent = "Copiado";
  setTimeout(() => { copyButton.textContent = "Copiar HTML"; }, 1500);
});
</script>
</body>
</html>`;
};

const handleRequest = async (request: IncomingMessage, response: ServerResponse) => {
  const requestUrl = new URL(request.url ?? "/", "http://localhost");
  const { pathname } = requestUrl;
  if (pathname === COMPONENT_SAVE_PATH && request.method === "POST") {
    const record = saveComponent(JSON.parse(await readBody(request)));
    sendJson(response, 201, { componente: record, galeria: `${COMPONENT_GALLERY_PATH}?categoria=${encodeURIComponent(record.categoria)}` });
    return;
  }
  if (pathname === COMPONENT_DELETE_PATH && request.method === "POST") {
    const { id: componentId } = JSON.parse(await readBody(request));
    if (!ITEM_ID_PATTERN.test(componentId ?? "")) return sendJson(response, 400, { error: "id inválido" });
    rmSync(join(COMPONENTS_DIR, componentId), { recursive: true, force: true });
    sendJson(response, 200, { borrado: true });
    return;
  }
  if (pathname === `${COMPONENT_GALLERY_PATH}/categorias`) {
    sendJson(response, 200, { categorias: listCategories() });
    return;
  }
  if (pathname === COMPONENT_GALLERY_PATH || pathname === `${COMPONENT_GALLERY_PATH}/`) {
    response.setHeader("content-type", "text/html; charset=utf-8");
    response.end(renderGallery(requestUrl.searchParams.get("categoria")));
    return;
  }
  const [componentId = "", fileName = HTML_FILE_NAME] = pathname
    .slice(COMPONENT_GALLERY_PATH.length + 1)
    .split("/");
  const filePath = join(COMPONENTS_DIR, componentId, fileName);
  if (
    !ITEM_ID_PATTERN.test(componentId) ||
    ![HTML_FILE_NAME, CAPTURE_FILE_NAME].includes(fileName) ||
    !existsSync(filePath) ||
    !statSync(filePath).isFile()
  ) {
    response.statusCode = 404;
    response.end("Componente no encontrado");
    return;
  }
  response.setHeader("content-type", fileName === CAPTURE_FILE_NAME ? "image/webp" : "text/html; charset=utf-8");
  response.end(readFileSync(filePath));
};

export const componentGallery = (): Plugin => ({
  name: "react-scan-lens-component-gallery",
  apply: "serve",
  configureServer(server) {
    server.middlewares.use((request, response, next) => {
      const requestPath = request.url ?? "";
      if (
        !requestPath.startsWith(COMPONENT_GALLERY_PATH) &&
        !requestPath.startsWith(COMPONENT_SAVE_PATH) &&
        !requestPath.startsWith(COMPONENT_DELETE_PATH)
      ) {
        next();
        return;
      }
      handleRequest(request, response).catch((error: Error) => {
        sendJson(response, 500, { error: error.message });
      });
    });
  },
});
