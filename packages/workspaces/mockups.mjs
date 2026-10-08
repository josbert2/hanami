// The lens's mockups (~/.cache/agentation/mockups) inside Workspaces: listed per project, served from here so the
// lens server doesn't need to be up, and turned into requests (pass to code, a new version, a new mockup).
import { existsSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, normalize } from "node:path";

const MOCKUPS_DIRECTORY = join(homedir(), ".cache", "agentation", "mockups");
const PROJECTS_FILE = join(homedir(), ".config", "agentation", "proyectos.json");
const MOCKUP_ID_PATTERN = /^[\w-]+$/;
const LIST_LIMIT = 300;
const CATEGORY_MAX = 40;
const NO_CATEGORY = "Sin categoría";
const ROUTE_NOISE = new Set(["dashboard", "admin", "app", "panel", "es", "en", "index", "home", "new", "edit", "create"]);
const capitalize = (text) => (text ? text[0].toUpperCase() + text.slice(1) : text);

// Its category: the one you gave it, or a guess from the page's route (/dashboard/channels → Channels) or the id.
const categoryOf = (meta, mockupId) => {
  if (meta.categoria) return String(meta.categoria);
  const fromPage = (() => {
    try {
      return meta.pagina ? new URL(meta.pagina).pathname : "";
    } catch {
      return "";
    }
  })();
  // meta.ruta is sometimes the element's CSS path, not the page's: only a real route counts.
  const route = fromPage || (/^\/[^\s>]*$/.test(String(meta.ruta ?? "")) ? meta.ruta : "");
  const segment = String(route).split("/").filter((part) => part && !ROUTE_NOISE.has(part.toLowerCase()) && !/^\d+$/.test(part) && !/^[0-9a-f-]{16,}$/i.test(part))[0];
  // "Canales: la lista…" → Canales.
  const lead = String(meta.pedido ?? "").match(/^\s*([^:\n]{2,24}):/)?.[1]?.trim();
  if (lead) return capitalize(lead);
  if (segment) return capitalize(decodeURIComponent(segment).replace(/[-_]+/g, " "));
  const slug = mockupId.match(/^manual-\d{8}-\d{4}-([a-z0-9]+)/i)?.[1];
  return slug ? capitalize(slug) : NO_CATEGORY;
};

const readJson = (filePath, fallback) => {
  try {
    return JSON.parse(readFileSync(filePath, "utf8"));
  } catch {
    return fallback;
  }
};
const expandHome = (path) => String(path ?? "").replace(/^~(?=\/|$)/, homedir()).replace(/\/+$/, "");
const originOf = (url) => {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
};

const mockupDirectory = (mockupId) => {
  if (!MOCKUP_ID_PATTERN.test(mockupId)) throw new Error("Mockup inválido");
  const directory = normalize(join(MOCKUPS_DIRECTORY, mockupId));
  if (!directory.startsWith(`${MOCKUPS_DIRECTORY}/`) || !existsSync(directory)) throw new Error("No existe ese mockup");
  return directory;
};

// Each mockup is filed under the workspace it belongs to: same page origin as the project, or made by its agent.
export const listMockups = ({ workspaces, currentId }) => {
  if (!existsSync(MOCKUPS_DIRECTORY)) return [];
  const projects = readJson(PROJECTS_FILE, []);
  const owners = workspaces.map((workspace) => {
    const project = projects.find((candidate) => expandHome(candidate.ruta) === workspace.path);
    return { ...workspace, origin: project?.url ? originOf(project.url) : null };
  });
  // Agentation projects with no workspace yet still get their own group, under the project's name.
  for (const project of projects) {
    if (owners.some((workspace) => workspace.path === expandHome(project.ruta))) continue;
    owners.push({ id: `proyecto:${project.nombre}`, name: project.nombre, path: expandHome(project.ruta), agentName: project.nombre, origin: project.url ? originOf(project.url) : null });
  }
  // The current workspace wins a tie, so a mockup shared by two never leaves the one you're in.
  owners.sort((first, second) => Number(second.id === currentId) - Number(first.id === currentId));
  return readdirSync(MOCKUPS_DIRECTORY)
    .filter((mockupId) => existsSync(join(MOCKUPS_DIRECTORY, mockupId, "mockup.html")))
    .map((mockupId) => {
      const directory = join(MOCKUPS_DIRECTORY, mockupId);
      const meta = readJson(join(directory, "meta.json"), {});
      const pageOrigin = meta.pagina ? originOf(meta.pagina) : null;
      const folder = meta.carpeta ? expandHome(meta.carpeta) : "";
      const assigned = meta.workspaceId ? owners.find((workspace) => workspace.id === meta.workspaceId) : null;
      const owner =
        assigned ??
        owners.find((workspace) => folder && (folder === workspace.path || folder.startsWith(`${workspace.path}/`))) ??
        owners.find((workspace) => (workspace.origin && pageOrigin === workspace.origin) || (workspace.agentName && meta.generadoPor === workspace.agentName));
      return {
        id: mockupId,
        request: meta.pedido || mockupId,
        mode: meta.modo || "rediseno",
        page: meta.pagina || "",
        element: meta.elemento || "",
        madeBy: meta.generadoPor || "",
        createdAt: Date.parse(meta.creado ?? "") || statSync(join(directory, "mockup.html")).mtimeMs,
        hasCapture: existsSync(join(directory, "captura.webp")),
        category: categoryOf(meta, mockupId),
        workspaceId: owner?.id ?? null,
        workspaceName: owner?.name ?? null,
        isThisProject: owner?.id === currentId,
      };
    })
    .sort((first, second) => second.createdAt - first.createdAt)
    .slice(0, LIST_LIMIT);
};

// Mockups written next to a project (meta.carpeta) point to its images with relative paths (../frontend/public/…):
// served from here they resolve through /api/local against that folder.
export const mockupAssetBase = (mockupId) => {
  const meta = readJson(join(mockupDirectory(mockupId), "meta.json"), {});
  return meta.carpeta ? `/api/local${expandHome(meta.carpeta)}/` : null;
};

export const withBaseHref = (html, baseHref) => {
  if (!baseHref || /<base\s/i.test(html)) return html;
  const tag = `<base href="${baseHref.replace(/"/g, "%22")}">`;
  return /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (head) => `${head}${tag}`) : `${tag}${html}`;
};

// Sorting the made mockups: assign them to a workspace (null goes back to the automatic guess) and/or a category.
export const organizeMockups = ({ ids, workspaceId, category }) => {
  const changed = [];
  for (const mockupId of (Array.isArray(ids) ? ids : []).map(String)) {
    let directory;
    try {
      directory = mockupDirectory(mockupId);
    } catch {
      continue;
    }
    const metaPath = join(directory, "meta.json");
    const meta = readJson(metaPath, {});
    if (workspaceId !== undefined) {
      if (workspaceId) meta.workspaceId = String(workspaceId);
      else delete meta.workspaceId;
    }
    if (category !== undefined) {
      const clean = String(category ?? "").trim().slice(0, CATEGORY_MAX);
      if (clean) meta.categoria = clean;
      else delete meta.categoria;
    }
    const temporary = `${metaPath}.${process.pid}.tmp`;
    writeFileSync(temporary, JSON.stringify(meta, null, 2));
    renameSync(temporary, metaPath);
    changed.push(mockupId);
  }
  return { changed };
};

export const mockupFile = (mockupId, fileName) => {
  const filePath = join(mockupDirectory(mockupId), fileName);
  if (!existsSync(filePath)) throw new Error("No existe ese archivo");
  return filePath;
};

// The request a mockup becomes: implement it (one variant or the only design), a new version, or a brand new one.
export const mockupPrompt = ({ action, mockupId, variant, change, request }) => {
  if (action === "new") return `/mockup ${String(request ?? "").trim()}`;
  const directory = mockupDirectory(mockupId);
  const meta = readJson(join(directory, "meta.json"), {});
  const context = [
    `Mockup: ${join(directory, "mockup.html")} (ábrelo con Read).`,
    meta.pedido ? `Pedido original: ${meta.pedido}` : "",
    meta.pagina ? `Página: ${meta.pagina}` : "",
    meta.ruta ? `Elemento: ${meta.ruta}` : "",
    existsSync(join(directory, "componente.html")) ? `HTML del componente tal como estaba: ${join(directory, "componente.html")}` : "",
    existsSync(join(directory, "captura.webp")) ? `Captura de cómo estaba: ${join(directory, "captura.webp")}` : "",
  ].filter(Boolean);
  if (action === "implement") {
    return [
      `Implementa en el código real el mockup aprobado${variant ? ` (la ${variant})` : ""}.`,
      ...context,
      "\nSigue el diseño del mockup con los componentes, tokens y estilos del proyecto (nada de copiar su CSS suelto). Cuando termines, dime qué archivos tocaste.",
    ].join("\n");
  }
  if (action === "vary") {
    return [
      `Usa el comando /mockup para armar una nueva versión del mockup ${mockupId} con este cambio: ${String(change ?? "").trim()}`,
      ...context,
    ].join("\n");
  }
  throw new Error("Acción desconocida");
};
