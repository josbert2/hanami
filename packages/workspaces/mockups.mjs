// The lens's mockups (~/.cache/agentation/mockups) inside Workspaces: listed per project, served from here so the
// lens server doesn't need to be up, and turned into requests (pass to code, a new version, a new mockup).
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join, normalize } from "node:path";

const MOCKUPS_DIRECTORY = join(homedir(), ".cache", "agentation", "mockups");
const PROJECTS_FILE = join(homedir(), ".config", "agentation", "proyectos.json");
const MOCKUP_ID_PATTERN = /^[\w-]+$/;
const LIST_LIMIT = 150;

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
      const owner =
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
        workspaceId: owner?.id ?? null,
        workspaceName: owner?.name ?? null,
        isThisProject: owner?.id === currentId,
      };
    })
    .sort((first, second) => second.createdAt - first.createdAt)
    .slice(0, LIST_LIMIT);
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
