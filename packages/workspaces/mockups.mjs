// The lens's mockups (~/.cache/agentation/mockups) inside Workspaces: listed per project, served from here so the
// lens server doesn't need to be up, and turned into requests (pass to code, a new version, a new mockup).
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { mockupStatuses } from "./mockups-db.mjs";
import { normalizeOrigin } from "./page-origin.mjs";
import { reactPage } from "./react-page.mjs";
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
// localhost and 127.0.0.1 count as the same page, like the toolbar's workspace match in server.mjs.
const originOf = (url) => normalizeOrigin(url) || null;

const mockupDirectory = (mockupId) => {
  if (!MOCKUP_ID_PATTERN.test(mockupId)) throw new Error("Mockup inválido");
  const directory = normalize(join(MOCKUPS_DIRECTORY, mockupId));
  if (!directory.startsWith(`${MOCKUPS_DIRECTORY}/`) || !existsSync(directory)) throw new Error("No existe ese mockup");
  return directory;
};

// Each mockup is filed under the workspace it belongs to: same page origin as the project, or made by its agent.
// A React mockup (mockup.tsx) gets its mockup.html written once: the page that loads it, so everything that reads a
// mockup's page (the views, thumbnails, captures) works the same for both kinds.
const ensureReactPage = (mockupId) => {
  if (!MOCKUP_ID_PATTERN.test(mockupId)) return;
  const directory = join(MOCKUPS_DIRECTORY, mockupId);
  const source = join(directory, "mockup.tsx");
  const page = join(directory, "mockup.html");
  if (!existsSync(source) || existsSync(page)) return;
  const meta = readJson(join(directory, "meta.json"), {});
  writeFileSync(page, reactPage({ file: source, title: meta.pedido || mockupId }));
};

const kindOf = (directory) => (existsSync(join(directory, "mockup.tsx")) ? "react" : "html");

export const listMockups = ({ workspaces, currentId, includeArchived = false }) => {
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
  const statuses = mockupStatuses();
  return readdirSync(MOCKUPS_DIRECTORY)
    .filter((mockupId) => {
      ensureReactPage(mockupId);
      return existsSync(join(MOCKUPS_DIRECTORY, mockupId, "mockup.html"));
    })
    .filter((mockupId) => !statuses.get(mockupId)?.deletedAt && (includeArchived || !statuses.get(mockupId)?.archivedAt))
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
        kind: kindOf(directory),
        updatedAt: statSync(join(directory, "mockup.html")).mtimeMs,
        archived: Boolean(statuses.get(mockupId)?.archivedAt),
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
// Mockups an agent registered during a run land with no workspace when it saves them without a folder or page: once the
// run ends, the ones created while it ran and still unowned go to the run's workspace (never ones already filed).
export const claimRunMockups = ({ workspaceId, since }) => {
  if (!workspaceId || !existsSync(MOCKUPS_DIRECTORY)) return [];
  const claimed = [];
  for (const mockupId of readdirSync(MOCKUPS_DIRECTORY)) {
    const file = join(MOCKUPS_DIRECTORY, mockupId, "meta.json");
    if (!existsSync(join(MOCKUPS_DIRECTORY, mockupId, "mockup.html"))) continue;
    const meta = readJson(file, null);
    if (!meta || meta.workspaceId || meta.carpeta || meta.pagina) continue;
    const createdAt = Date.parse(meta.creado ?? "") || statSync(join(MOCKUPS_DIRECTORY, mockupId, "mockup.html")).mtimeMs;
    if (createdAt < since) continue;
    writeFileSync(file, JSON.stringify({ ...meta, workspaceId: String(workspaceId) }, null, 2));
    claimed.push(mockupId);
  }
  return claimed;
};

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
  if (fileName === "mockup.html") ensureReactPage(mockupId);
  const filePath = join(mockupDirectory(mockupId), fileName);
  if (!existsSync(filePath)) throw new Error("No existe ese archivo");
  return filePath;
};

// ── Versions: a copy of mockup.html before every change made from the Mockups view, to look back and restore. ──
const VERSIONS_FOLDER = "versiones";
const VERSIONS_KEPT = 40;
const versionsIndexPath = (directory) => join(directory, VERSIONS_FOLDER, "index.json");
const readVersions = (directory) => readJson(versionsIndexPath(directory), []);

export const snapshotMockup = (mockupId, reason) => {
  const directory = mockupDirectory(mockupId);
  const versions = readVersions(directory);
  const version = (versions.at(-1)?.version ?? 0) + 1;
  mkdirSync(join(directory, VERSIONS_FOLDER), { recursive: true });
  copyFileSync(join(directory, "mockup.html"), join(directory, VERSIONS_FOLDER, `v${version}.html`));
  const kept = [...versions, { version, savedAt: Date.now(), reason: String(reason ?? "").slice(0, 160) }].slice(-VERSIONS_KEPT);
  writeFileSync(versionsIndexPath(directory), JSON.stringify(kept, null, 2));
  return version;
};

// What the view polls: when the page last changed (the agent editing it shows up live) and its saved versions.
export const mockupInfo = (mockupId) => {
  const directory = mockupDirectory(mockupId);
  const meta = readJson(join(directory, "meta.json"), {});
  return {
    id: mockupId,
    request: meta.pedido || mockupId,
    mode: meta.modo || "rediseno",
    page: meta.pagina || "",
    folder: meta.carpeta || "",
    category: categoryOf(meta, mockupId),
    kind: kindOf(directory),
    createdAt: Date.parse(meta.creado ?? "") || 0,
    updatedAt: statSync(join(directory, "mockup.html")).mtimeMs,
    versions: readVersions(directory).filter((item) => existsSync(join(directory, VERSIONS_FOLDER, `v${item.version}.html`))),
  };
};

export const mockupVersionFile = (mockupId, version) => {
  const filePath = join(mockupDirectory(mockupId), VERSIONS_FOLDER, `v${Number.parseInt(version, 10)}.html`);
  if (!existsSync(filePath)) throw new Error("No existe esa versión");
  return filePath;
};

// Restoring keeps what is there now as one more version, so a restore can be undone too.
export const restoreMockup = (mockupId, version) => {
  const source = mockupVersionFile(mockupId, version);
  snapshotMockup(mockupId, `Antes de volver a la versión ${version}`);
  copyFileSync(source, join(mockupDirectory(mockupId), "mockup.html"));
  return mockupInfo(mockupId);
};

// The request a mockup becomes: implement it (one variant or the only design), a new version, or a brand new one.
// Nothing may go missing: every mockup flow (new, edit, vary, implement) carries this, because agents redesigning a
// screen kept dropping a button or an action on the way.
export const NOTHING_FORGOTTEN = [
  "Regla de oro — no se pierde nada:",
  "1. Antes de diseñar, haz el inventario completo de la pantalla real (su código, el mockup actual o la captura): cada botón y acción (también los de cabecera, filas, menús «…», modales y atajos), cada link, filtro, buscador, pestaña, campo, columna, dato, contador, estado (cargando, vacío, error, sin permiso) y texto de ayuda.",
  "2. Todo lo del inventario tiene que seguir en el resultado, en cada variante: puedes moverlo, agruparlo, renombrarlo o esconderlo en un menú, nunca quitarlo. Si algo de verdad sobra, no lo borres: dilo y pregunta.",
  "3. Antes de terminar, recorre el inventario punto por punto contra lo que hiciste y corrige lo que falte. En tu mensaje final pon «Inventario: N de N» y nombra cualquier cosa que hayas movido o escondido.",
].join("\n");

export const mockupPrompt = ({ action, mockupId, variant, change, request, notes }) => {
  if (action === "new") return `/mockup ${String(request ?? "").trim()}\n${NOTHING_FORGOTTEN}\nRegistra el mockup corriendo el comando de registro desde la carpeta del proyecto (el cwd de esta sesión), no desde la carpeta de mockups, para que quede en este workspace.`;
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
      `\n${NOTHING_FORGOTTEN}\nEn el código, el inventario es lo que la pantalla hacía antes (sus rutas, botones, acciones y permisos) más lo que agrega el mockup: nada de eso puede quedar sin funcionar.`,
    ].join("\n");
  }
  // Edit in place from the Mockups view: the same file, with what to change and the notes pinned on its elements.
  if (action === "edit") {
    const pins = (Array.isArray(notes) ? notes : []).slice(0, 30).map((note, index) => {
      const where = [note.frame ? `en «${String(note.frame).slice(0, 60)}»` : "", note.selector ? `elemento \`${String(note.selector).slice(0, 200)}\`` : "", note.text ? `(dice «${String(note.text).slice(0, 80)}»)` : ""].filter(Boolean).join(" ");
      return `${index + 1}. ${where}: ${String(note.note ?? "").trim()}`;
    });
    return [
      `Edita en su lugar el mockup ${mockupId}: cambia el mismo archivo, no armes uno nuevo ni lo registres otra vez.`,
      ...context,
      String(change ?? "").trim() ? `\nQué cambiar:\n${String(change).trim()}` : "",
      pins.length ? `\nNotas sobre elementos del mockup:\n${pins.join("\n")}` : "",
      `\n${NOTHING_FORGOTTEN}\nCambia solo lo que se pide; todo lo demás del mockup queda igual.`,
      "\nSigue mis reglas de diseño (~/.config/agentation/mockup-prompt.md) y los tokens y fuentes que ya usa el mockup (no cambies la tipografía salvo que te lo pida). Deja cada variante o estado en su contenedor con data-frame=\"<su nombre>\" (por ejemplo data-frame=\"Variante 2 · Tabla\" o data-frame=\"Vacío\"), así la vista Mockups los separa. Guarda el archivo con Write o Edit: la vista se recarga sola. Al terminar dime en una línea qué cambiaste.",
    ].filter(Boolean).join("\n");
  }
  if (action === "vary") {
    return [
      `Usa el comando /mockup para armar una nueva versión del mockup ${mockupId} con este cambio: ${String(change ?? "").trim()}`,
      ...context,
      NOTHING_FORGOTTEN,
    ].join("\n");
  }
  throw new Error("Acción desconocida");
};

// ── Nuevo mockup as a conversation: from one line, what Mochi can deduce and what it still has to ask. ──
const ASSIST_OPTIONS = {
  mode: ["variantes", "rediseno", "estados", "tamanos"],
  platform: ["Web de escritorio", "Web responsive", "Móvil", "App de escritorio"],
  theme: ["Claro", "Oscuro", "Los dos"],
  density: ["Aireada", "Normal", "Compacta"],
  direction: ["Fiel al proyecto", "Minimalista", "Editorial", "Atrevida"],
  tone: ["Cercano", "Profesional", "Directo y breve", "Los del proyecto"],
  data: ["Reales del proyecto", "Inventados creíbles"],
};
const ASSIST_CONTEXT_CHARS = 1800;
const ASSIST_OPTION_CHARS = 70;

const projectNotes = (folder) => {
  for (const name of ["CLAUDE.md", "AGENTS.md", "README.md"]) {
    try {
      const text = readFileSync(join(folder, name), "utf8").trim();
      if (text) return text.slice(0, ASSIST_CONTEXT_CHARS);
    } catch {}
  }
  return "";
};

export const mockupAssistPrompt = ({ idea, workspace, recentRequests, conversation = [], page = "" }) =>
  [
    "Eres Mochi, quien arma mockups de UI. El usuario escribió en una línea qué quiere diseñar. Deduce lo que puedas y decide qué falta preguntarle.",
    conversation.length ? `Lo mandó desde tu chat sobre una página del proyecto. La conversación reciente ahí (úsala para entender qué pantalla quiere aunque el pedido sea vago):\n${conversation.join("\n")}` : "",
    page ? `Página desde donde lo mandó: ${page}` : "",
    `Proyecto: ${workspace.name} (${workspace.path}).`,
    recentRequests.length ? `Mockups recientes de este proyecto:\n- ${recentRequests.join("\n- ")}` : "",
    projectNotes(workspace.path) ? `Notas del proyecto:\n${projectNotes(workspace.path)}` : "",
    `Pedido del usuario: «${idea || "(vacío: sale de la conversación)"}»`,
    "",
    "Responde SOLO con un JSON válido, sin texto antes ni después, con esta forma:",
    `{"title":"título corto, máx. 6 palabras","brief":"el pedido reescrito en 2-3 frases concretas: qué pantalla, qué muestra, qué datos","known":{"mode":"${ASSIST_OPTIONS.mode.join("|")}","platform":"${ASSIST_OPTIONS.platform.join("|")}","theme":"${ASSIST_OPTIONS.theme.join("|")}","density":"${ASSIST_OPTIONS.density.join("|")}","direction":"${ASSIST_OPTIONS.direction.join("|")}","tone":"${ASSIST_OPTIONS.tone.join("|")}","data":"${ASSIST_OPTIONS.data.join("|")}"},"audience":{"guess":"para quién es y dónde se usa, o null si no se puede deducir","options":["4 opciones cortas"]},"goal":{"guess":"qué tiene que pensar, sentir o hacer quien lo vea, o null","options":["4 opciones cortas de qué tiene que pensar, sentir o hacer quien lo vea"]},"ready":true,"missing":"la pregunta corta que falta hacerle, o null"}`,
    "ready es true solo si con el brief se sabe qué pantalla es y qué muestra, y se puede diseñar sin preguntarle nada más; si falta algo esencial, ready es false y missing dice qué falta en una pregunta corta.",
    "En known pon solo las claves que se deducen con confianza del pedido o del proyecto, con uno de los valores listados exactos. Español neutro (tú), frases cortas, sin palabras de relleno ni promesas. No inventes datos que no estén en el pedido o el proyecto.",
  ]
    .filter(Boolean)
    .join("\n");

const cleanOptions = (list) =>
  (Array.isArray(list) ? list : [])
    .map((item) => String(item ?? "").trim().replace(/[.\s]+$/, ""))
    .filter(Boolean)
    .slice(0, 4)
    .map((item) => item.slice(0, ASSIST_OPTION_CHARS));

// Whatever the model answered, only known keys with allowed values pass.
export const parseMockupAssist = (raw) => {
  const match = String(raw ?? "").match(/\{[\s\S]*\}/);
  let data = {};
  try {
    data = match ? JSON.parse(match[0]) : {};
  } catch {
    data = {};
  }
  const known = {};
  for (const [key, allowed] of Object.entries(ASSIST_OPTIONS)) {
    const value = data.known?.[key];
    if (typeof value === "string" && allowed.includes(value)) known[key] = value;
  }
  const guess = typeof data.audience?.guess === "string" && data.audience.guess.trim() && data.audience.guess !== "null" ? data.audience.guess.trim().slice(0, 140) : null;
  return {
    title: typeof data.title === "string" ? data.title.trim().slice(0, 60) : "",
    brief: typeof data.brief === "string" ? data.brief.trim().slice(0, 600) : "",
    known,
    audience: { guess, options: cleanOptions(data.audience?.options) },
    ready: data.ready === true && typeof data.brief === "string" && data.brief.trim().length > 0,
    missing: typeof data.missing === "string" && data.missing.trim() && data.missing !== "null" ? data.missing.trim().slice(0, 160) : null,
    goal: { guess: typeof data.goal?.guess === "string" && data.goal.guess.trim() && data.goal.guess !== "null" ? data.goal.guess.trim().slice(0, 140) : null, options: cleanOptions(data.goal?.options) },
  };
};
