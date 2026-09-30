import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { homedir } from "node:os";
import { join } from "node:path";
import type { Plugin } from "vite";

interface LibraryItem {
  id: string;
  workspace: string;
  deleteId: string;
  deleteFile?: string;
  kind: "captura" | "grabacion" | "mockup";
  title: string;
  page?: string;
  createdAt: string;
  previewUrl: string;
  openUrl: string;
  downloadName: string;
}

export const CAPTURE_UPLOAD_PATH = "/__react-scan/captura";
export const CAPTURE_FILES_PATH = "/__react-scan/capturas";
export const LIBRARY_PATH = "/__react-scan/biblioteca";
export const LIBRARY_DELETE_PATH = "/__react-scan/biblioteca-borrar";
export const WORKSPACES_PATH = "/__react-scan/espacios";

const AGENTATION_CACHE_DIR = join(homedir(), ".cache", "agentation");
const CAPTURES_DIR = join(AGENTATION_CACHE_DIR, "capturas");
const RECORDINGS_DIR = join(AGENTATION_CACHE_DIR, "grabaciones");
const MOCKUPS_DIR = join(AGENTATION_CACHE_DIR, "mockups");
const CAPTURE_FILE_NAME = "captura.png";
const RECORD_FILE_NAME = "meta.json";
const ITEM_ID_PATTERN = /^[a-z0-9-]+$/;
const MAX_UPLOAD_BYTES = 60 * 1024 * 1024;
const WORKSPACES_FILE = join(AGENTATION_CACHE_DIR, "espacios.json");
const WORKSPACE_NAME_PATTERN = /^[\p{L}\p{N} ._&-]{1,60}$/u;

const KIND_LABELS: Record<LibraryItem["kind"], string> = {
  captura: "Capturas",
  grabacion: "Grabaciones",
  mockup: "Mockups",
};

const CAPTURE_TYPE_LABELS: Record<string, string> = {
  elemento: "Elemento",
  area: "Área",
  visible: "Pantalla visible",
  pagina: "Página completa",
  editada: "Captura editada",
  dibujo: "Dibujo sobre la pantalla",
};

const readJsonFile = (filePath: string): Record<string, string> => {
  try {
    return JSON.parse(readFileSync(filePath, "utf8"));
  } catch {
    return {};
  }
};

const readRawBody = async (request: IncomingMessage) => {
  const chunks: Array<Buffer> = [];
  let totalBytes = 0;
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buffer.length;
    if (totalBytes > MAX_UPLOAD_BYTES) throw new Error("La captura es demasiado grande");
    chunks.push(buffer);
  }
  return Buffer.concat(chunks);
};

const sendJson = (response: ServerResponse, statusCode: number, payload: unknown) => {
  response.statusCode = statusCode;
  response.setHeader("Content-Type", "application/json");
  response.end(JSON.stringify(payload));
};

const readOrigin = (request: IncomingMessage) => `http://${request.headers.host ?? "localhost"}`;

const listIds = (directory: string) =>
  existsSync(directory)
    ? readdirSync(directory).filter((entryName) => ITEM_ID_PATTERN.test(entryName))
    : [];

const fileTime = (filePath: string) =>
  existsSync(filePath) ? statSync(filePath).mtime.toISOString() : "";

const listLibraryItems = (): Array<LibraryItem> => {
  const captures = listIds(CAPTURES_DIR)
    .filter((captureId) => existsSync(join(CAPTURES_DIR, captureId, CAPTURE_FILE_NAME)))
    .map((captureId): LibraryItem => {
      const record = readJsonFile(join(CAPTURES_DIR, captureId, RECORD_FILE_NAME));
      const imageUrl = `${CAPTURE_FILES_PATH}/${captureId}/${CAPTURE_FILE_NAME}`;
      return {
        id: captureId,
        deleteId: captureId,
        workspace: record.espacio ?? "",
        kind: "captura",
        title: CAPTURE_TYPE_LABELS[record.tipo] ?? "Captura",
        page: record.pagina,
        createdAt: record.creado || fileTime(join(CAPTURES_DIR, captureId, CAPTURE_FILE_NAME)),
        previewUrl: imageUrl,
        openUrl: imageUrl,
        downloadName: `${captureId}.png`,
      };
    });
  const recordings = listIds(RECORDINGS_DIR)
    .filter((recordingId) => existsSync(join(RECORDINGS_DIR, recordingId, "grabacion.webm")))
    .map((recordingId): LibraryItem => {
      const record = readJsonFile(join(RECORDINGS_DIR, recordingId, RECORD_FILE_NAME));
      return {
        id: recordingId,
        deleteId: recordingId,
        workspace: record.espacio ?? "",
        kind: "grabacion",
        title: record.duracion
          ? `Grabación de ${Math.round(Number(record.duracion))} s`
          : "Grabación",
        page: record.pagina,
        createdAt: record.creado || fileTime(join(RECORDINGS_DIR, recordingId, "grabacion.webm")),
        previewUrl: `/__react-scan/grabaciones/${recordingId}/grabacion.webm`,
        openUrl: `/__react-scan/grabaciones/${recordingId}/grabacion.webm`,
        downloadName: `${recordingId}.webm`,
      };
    });
  const editedVideos = listIds(RECORDINGS_DIR).flatMap((recordingId) =>
    readdirSync(join(RECORDINGS_DIR, recordingId))
      .filter((fileName) => /^editado-\d+\.(mp4|gif)$/.test(fileName))
      .map((fileName): LibraryItem => {
        const fileUrl = `/__react-scan/grabaciones/${recordingId}/${fileName}`;
        const isGif = fileName.endsWith(".gif");
        return {
          id: `${recordingId}-${fileName}`,
          deleteId: recordingId,
          deleteFile: fileName,
          workspace:
            readJsonFile(join(RECORDINGS_DIR, recordingId, RECORD_FILE_NAME)).espacio ?? "",
          kind: "grabacion",
          title: isGif ? "GIF editado" : "Video editado",
          page: readJsonFile(join(RECORDINGS_DIR, recordingId, RECORD_FILE_NAME)).pagina,
          createdAt: fileTime(join(RECORDINGS_DIR, recordingId, fileName)),
          previewUrl: fileUrl,
          openUrl: fileUrl,
          downloadName: fileName,
        };
      }),
  );
  const mockups = listIds(MOCKUPS_DIR)
    .filter((mockupId) => existsSync(join(MOCKUPS_DIR, mockupId, "mockup.html")))
    .map((mockupId): LibraryItem => {
      const record = readJsonFile(join(MOCKUPS_DIR, mockupId, RECORD_FILE_NAME));
      return {
        id: mockupId,
        deleteId: mockupId,
        workspace: record.espacio ?? "",
        kind: "mockup",
        title: record.pedido || "Mockup",
        page: record.pagina,
        createdAt: record.creado || fileTime(join(MOCKUPS_DIR, mockupId, "mockup.html")),
        previewUrl: `/__react-scan/mockups/${mockupId}`,
        openUrl: `/__react-scan/mockups/${mockupId}`,
        downloadName: `${mockupId}.html`,
      };
    });
  return [...captures, ...recordings, ...editedVideos, ...mockups].sort((first, second) =>
    second.createdAt.localeCompare(first.createdAt),
  );
};

const readStoredWorkspaces = (): Array<string> => {
  try {
    const storedWorkspaces: unknown = JSON.parse(readFileSync(WORKSPACES_FILE, "utf8"));
    return Array.isArray(storedWorkspaces)
      ? storedWorkspaces.filter((name): name is string => typeof name === "string")
      : [];
  } catch {
    return [];
  }
};

const listWorkspaces = () =>
  Array.from(
    new Set([
      ...readStoredWorkspaces(),
      ...listLibraryItems()
        .map((item) => item.workspace)
        .filter(Boolean),
    ]),
  ).sort((first, second) => first.localeCompare(second));

const addWorkspace = (workspaceName: string) => {
  mkdirSync(AGENTATION_CACHE_DIR, { recursive: true });
  const workspaces = Array.from(new Set([...readStoredWorkspaces(), workspaceName]));
  writeFileSync(WORKSPACES_FILE, `${JSON.stringify(workspaces, null, 2)}\n`);
  return listWorkspaces();
};

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

const renderPreview = (item: LibraryItem) => {
  if (item.kind === "captura") return `<img src="${item.previewUrl}" alt="" loading="lazy" />`;
  if (item.kind === "grabacion" && item.previewUrl.endsWith(".gif"))
    return `<img src="${item.previewUrl}" alt="" loading="lazy" />`;
  if (item.kind === "grabacion")
    return `<video src="${item.previewUrl}#t=0.5" muted preload="metadata"></video>`;
  return `<iframe src="${item.previewUrl}" loading="lazy" tabindex="-1" title="${escapeHtml(item.title)}"></iframe>`;
};

const renderCard = (item: LibraryItem) => {
  const createdAt = item.createdAt
    ? new Date(item.createdAt).toLocaleString("es", { dateStyle: "medium", timeStyle: "short" })
    : "";
  return `<article class="card" data-kind="${item.kind}">
  <a class="thumb ${item.kind}" href="${item.openUrl}" target="_blank" rel="noopener">${renderPreview(item)}</a>
  <div class="body">
    <div class="meta"><span class="pill ${item.kind}">${KIND_LABELS[item.kind].slice(0, -1)}</span><time>${escapeHtml(createdAt)}</time></div>
    <p class="title">${escapeHtml(item.title)}</p>
    ${item.page ? `<p class="page">${escapeHtml(item.page)}</p>` : ""}
    <div class="actions">
      <a class="primary" href="${item.openUrl}" target="_blank" rel="noopener">Abrir</a>
      <a href="${item.openUrl}" download="${escapeHtml(item.downloadName)}">Descargar</a>
      <button type="button" data-copy="${item.openUrl}">Copiar link</button>
      <button type="button" class="danger" data-delete-kind="${item.kind}" data-delete-id="${item.deleteId}"${item.deleteFile ? ` data-delete-file="${item.deleteFile}"` : ""}>Borrar</button>
    </div>
  </div>
</article>`;
};

const NO_WORKSPACE = "__sin-espacio__";

const buildLibraryUrl = (kind: string | null, workspace: string | null) => {
  const searchParams = new URLSearchParams();
  if (kind) searchParams.set("tipo", kind);
  if (workspace) searchParams.set("espacio", workspace);
  const query = searchParams.toString();
  return query ? `${LIBRARY_PATH}?${query}` : LIBRARY_PATH;
};

const renderLibrary = (activeKind: string | null, activeWorkspace: string | null) => {
  const everyItem = listLibraryItems();
  const matchesWorkspace = (item: LibraryItem) =>
    !activeWorkspace ||
    (activeWorkspace === NO_WORKSPACE ? !item.workspace : item.workspace === activeWorkspace);
  const allItems = everyItem.filter(matchesWorkspace);
  const items = activeKind ? allItems.filter((item) => item.kind === activeKind) : allItems;
  const countByKind = (kind: LibraryItem["kind"]) =>
    allItems.filter((item) => item.kind === kind).length;
  const filterLink = (kind: LibraryItem["kind"] | null, label: string, count: number) =>
    `<a href="${escapeHtml(buildLibraryUrl(kind, activeWorkspace))}"${kind === activeKind ? ' aria-current="page"' : ""}>${label} <span>${count}</span></a>`;
  const workspaces = listWorkspaces();
  const workspaceLink = (workspace: string | null, label: string) => {
    const count = everyItem.filter((item) =>
      !workspace
        ? true
        : workspace === NO_WORKSPACE
          ? !item.workspace
          : item.workspace === workspace,
    ).length;
    return `<a href="${escapeHtml(buildLibraryUrl(activeKind, workspace))}"${workspace === activeWorkspace ? ' aria-current="page"' : ""}>${escapeHtml(label)} <span>${count}</span></a>`;
  };
  const workspaceFilters = workspaces.length
    ? `<nav class="filters workspaces" aria-label="Filtrar por espacio">${[
        workspaceLink(null, "Todos los espacios"),
        ...workspaces.map((workspace) => workspaceLink(workspace, workspace)),
        workspaceLink(NO_WORKSPACE, "Sin espacio"),
      ].join("")}</nav>`
    : "";
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Biblioteca</title>
<style>
:root{--bg:#0a0a0a;--card:#121212;--border:#222;--text:#f2f2f2;--muted:#8a8a8a;--accent:#8e61e3;--soft:#cdb8ff}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font:14px/1.5 ui-sans-serif,system-ui,sans-serif}
main{max-width:1280px;margin:0 auto;padding:40px 16px}
h1{margin:0 0 4px;font-size:24px}
.lead{margin:0 0 20px;color:var(--muted)}
.filters{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 24px}
.filters a{display:inline-flex;align-items:center;gap:6px;min-height:36px;padding:0 12px;border:1px solid var(--border);border-radius:999px;color:var(--muted);text-decoration:none;font-size:13px}
.filters a:hover{color:var(--text);border-color:#3a3a3a}
.filters a[aria-current="page"]{background:rgba(142,97,227,.18);border-color:rgba(142,97,227,.5);color:var(--soft)}
.filters a span{font-size:11px;opacity:.75}
.filters.workspaces{margin-bottom:10px}
.filters.workspaces a[aria-current="page"]{background:rgba(126,226,184,.12);border-color:rgba(126,226,184,.45);color:#7ee2b8}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:16px}
.card{display:flex;flex-direction:column;background:var(--card);border:1px solid var(--border);border-radius:12px;overflow:hidden}
.thumb{position:relative;display:block;height:180px;overflow:hidden;border-bottom:1px solid var(--border);background:#161616}
.thumb img,.thumb video{width:100%;height:100%;object-fit:contain;background:#0e0e0e}
.thumb.mockup{background:#fff}
.thumb iframe{position:absolute;top:0;left:0;width:400%;height:400%;border:0;transform:scale(.25);transform-origin:0 0;pointer-events:none}
.body{display:flex;flex-direction:column;gap:6px;padding:12px 14px 14px}
.meta{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--muted)}
.meta time{margin-left:auto}
.pill{padding:1px 8px;border-radius:999px;font-weight:600}
.pill.captura{background:rgba(126,226,184,.12);color:#7ee2b8}
.pill.grabacion{background:rgba(248,113,113,.12);color:#fca5a5}
.pill.mockup{background:rgba(142,97,227,.15);color:var(--soft)}
.title{margin:0;font-weight:600;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.page{margin:0;font-size:12px;color:var(--muted);word-break:break-all}
.actions{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
.actions a,.actions button{min-height:32px;padding:0 10px;border:1px solid var(--border);border-radius:8px;background:transparent;color:var(--text);text-decoration:none;font:13px/30px ui-sans-serif,system-ui,sans-serif;cursor:pointer}
.actions a:hover,.actions button:hover{border-color:#3a3a3a}
.actions .primary{background:var(--accent);border-color:var(--accent);color:#fff}
.actions .danger{margin-left:auto;color:#f87171}
.actions .danger:hover{border-color:#5a2a2a}
.none{padding:48px;border:1px dashed var(--border);border-radius:12px;text-align:center;color:var(--muted)}
</style>
</head>
<body>
<main>
<h1>${activeWorkspace && activeWorkspace !== NO_WORKSPACE ? escapeHtml(activeWorkspace) : "Biblioteca"}</h1>
<p class="lead">Capturas, grabaciones y mockups en un solo lugar. Los más nuevos primero.</p>
${workspaceFilters}
<nav class="filters" aria-label="Filtrar por tipo">
${filterLink(null, "Todo", allItems.length)}
${filterLink("captura", "Capturas", countByKind("captura"))}
${filterLink("grabacion", "Grabaciones", countByKind("grabacion"))}
${filterLink("mockup", "Mockups", countByKind("mockup"))}
<a href="/__react-scan/componentes">Componentes →</a>
</nav>
${items.length ? `<div class="grid">${items.map(renderCard).join("\n")}</div>` : `<div class="none">Todavía no hay nada acá. Usa Capturar o Grabar en la toolbar de react-scan.</div>`}
</main>
<script>
document.addEventListener("click", async (event) => {
  const deleteButton = event.target.closest("[data-delete-kind]");
  if (deleteButton) {
    if (!confirm("¿Borrar este elemento de la biblioteca? No se puede deshacer.")) return;
    const response = await fetch("${LIBRARY_DELETE_PATH}", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: deleteButton.dataset.deleteKind, id: deleteButton.dataset.deleteId, file: deleteButton.dataset.deleteFile }),
    });
    if (response.ok) deleteButton.closest(".card").remove();
    else deleteButton.textContent = "No se pudo borrar";
    return;
  }
  const copyButton = event.target.closest("[data-copy]");
  if (!copyButton) return;
  navigator.clipboard.writeText(new URL(copyButton.dataset.copy, location.href).href).then(() => {
    copyButton.textContent = "Copiado";
    setTimeout(() => { copyButton.textContent = "Copiar link"; }, 1500);
  });
});
</script>
</body>
</html>`;
};

export const captureLibrary = (): Plugin => ({
  name: "react-scan-capture-library",
  apply: "serve",
  configureServer: (server) => {
    server.middlewares.use(CAPTURE_UPLOAD_PATH, async (request, response) => {
      if (request.method !== "POST") return sendJson(response, 405, { error: "Solo POST" });
      const searchParams = new URL(request.url ?? "", "http://localhost").searchParams;
      const captureId = searchParams.get("id") ?? "";
      if (!ITEM_ID_PATTERN.test(captureId))
        return sendJson(response, 400, { error: "id inválido" });
      try {
        const captureDir = join(CAPTURES_DIR, captureId);
        mkdirSync(captureDir, { recursive: true });
        writeFileSync(join(captureDir, CAPTURE_FILE_NAME), await readRawBody(request));
        writeFileSync(
          join(captureDir, RECORD_FILE_NAME),
          `${JSON.stringify(
            {
              id: captureId,
              tipo: searchParams.get("tipo") ?? "",
              pagina: searchParams.get("pagina") ?? "",
              espacio: (searchParams.get("espacio") ?? "").slice(0, 60),
              creado: new Date().toISOString(),
            },
            null,
            2,
          )}\n`,
        );
        sendJson(response, 201, {
          imageUrl: `${readOrigin(request)}${CAPTURE_FILES_PATH}/${captureId}/${CAPTURE_FILE_NAME}`,
          imagePath: join(captureDir, CAPTURE_FILE_NAME),
        });
      } catch (error) {
        sendJson(response, 500, { error: error instanceof Error ? error.message : String(error) });
      }
    });

    server.middlewares.use(CAPTURE_FILES_PATH, (request, response) => {
      const [captureId = "", fileName = ""] = (request.url ?? "")
        .split(/[?#]/)[0]
        .split("/")
        .filter(Boolean);
      if (!ITEM_ID_PATTERN.test(captureId) || fileName !== CAPTURE_FILE_NAME) {
        response.statusCode = 404;
        return response.end("No encontrado");
      }
      try {
        const imageContent = readFileSync(join(CAPTURES_DIR, captureId, CAPTURE_FILE_NAME));
        response.setHeader("Content-Type", "image/png");
        response.end(imageContent);
      } catch {
        response.statusCode = 404;
        response.end("No encontrado");
      }
    });

    server.middlewares.use(WORKSPACES_PATH, async (request, response) => {
      if (request.method === "GET")
        return sendJson(response, 200, { workspaces: listWorkspaces() });
      if (request.method !== "POST") return sendJson(response, 405, { error: "Solo GET o POST" });
      try {
        const { nombre } = JSON.parse((await readRawBody(request)).toString("utf8")) as {
          nombre?: string;
        };
        const workspaceName = (nombre ?? "").trim();
        if (!WORKSPACE_NAME_PATTERN.test(workspaceName))
          return sendJson(response, 400, { error: "Nombre inválido" });
        sendJson(response, 201, { workspaces: addWorkspace(workspaceName) });
      } catch (error) {
        sendJson(response, 500, { error: error instanceof Error ? error.message : String(error) });
      }
    });

    server.middlewares.use(LIBRARY_DELETE_PATH, async (request, response) => {
      if (request.method !== "POST") return sendJson(response, 405, { error: "Solo POST" });
      try {
        const { kind, id, file } = JSON.parse((await readRawBody(request)).toString("utf8")) as {
          kind?: string;
          id?: string;
          file?: string;
        };
        const baseDirectories: Record<string, string> = {
          captura: CAPTURES_DIR,
          grabacion: RECORDINGS_DIR,
          mockup: MOCKUPS_DIR,
        };
        const baseDirectory = kind ? baseDirectories[kind] : undefined;
        if (!baseDirectory || !id || !ITEM_ID_PATTERN.test(id)) {
          return sendJson(response, 400, { error: "Elemento inválido" });
        }
        if (file) {
          if (!/^editado-\d+\.(mp4|gif)$/.test(file))
            return sendJson(response, 400, { error: "Archivo inválido" });
          rmSync(join(baseDirectory, id, file), { force: true });
        } else {
          rmSync(join(baseDirectory, id), { recursive: true, force: true });
        }
        sendJson(response, 200, { deleted: true });
      } catch (error) {
        sendJson(response, 500, { error: error instanceof Error ? error.message : String(error) });
      }
    });

    server.middlewares.use(LIBRARY_PATH, (request, response) => {
      const activeKind = new URL(request.url ?? "", "http://localhost").searchParams.get("tipo");
      response.setHeader("Content-Type", "text/html; charset=utf-8");
      const activeWorkspace = new URL(request.url ?? "", "http://localhost").searchParams.get(
        "espacio",
      );
      response.end(
        renderLibrary(activeKind && activeKind in KIND_LABELS ? activeKind : null, activeWorkspace),
      );
    });
  },
});
