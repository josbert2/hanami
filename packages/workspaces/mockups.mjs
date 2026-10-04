// The lens's mockups (~/.cache/agentation/mockups) inside Workspaces: listed per project, served from here so the
// lens server doesn't need to be up, and turned into requests (pass to code, a new version, a new mockup).
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join, normalize } from "node:path";

const MOCKUPS_DIRECTORY = join(homedir(), ".cache", "agentation", "mockups");
const PROJECTS_FILE = join(homedir(), ".config", "agentation", "proyectos.json");
const MOCKUP_ID_PATTERN = /^[\w-]+$/;
const LIST_LIMIT = 60;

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

export const listMockups = ({ workspacePath, agentName }) => {
  if (!existsSync(MOCKUPS_DIRECTORY)) return [];
  const project = readJson(PROJECTS_FILE, []).find((candidate) => expandHome(candidate.ruta) === workspacePath);
  const projectOrigin = project?.url ? originOf(project.url) : null;
  return readdirSync(MOCKUPS_DIRECTORY)
    .filter((mockupId) => existsSync(join(MOCKUPS_DIRECTORY, mockupId, "mockup.html")))
    .map((mockupId) => {
      const directory = join(MOCKUPS_DIRECTORY, mockupId);
      const meta = readJson(join(directory, "meta.json"), {});
      const pageOrigin = meta.pagina ? originOf(meta.pagina) : null;
      return {
        id: mockupId,
        request: meta.pedido || mockupId,
        mode: meta.modo || "rediseno",
        page: meta.pagina || "",
        element: meta.elemento || "",
        madeBy: meta.generadoPor || "",
        createdAt: Date.parse(meta.creado ?? "") || statSync(join(directory, "mockup.html")).mtimeMs,
        hasCapture: existsSync(join(directory, "captura.webp")),
        isThisProject: Boolean((projectOrigin && pageOrigin === projectOrigin) || (agentName && meta.generadoPor === agentName)),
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
