#!/usr/bin/env node
// Registra cada sesión de Claude Code en el servidor de Agentation (claude-agent://<nombre>)
// para que aparezca en "Enviar a" de react-scan, y le entrega las anotaciones enviadas a ella.
// Si el servidor no está levantado no hace nada: nunca debe trabar una sesión.
//
// Nombre de la sesión, en este orden:
//   1. `/nombre-sesion <nombre>` escrito en la sesión (queda fijo para esa sesión)
//   2. AGENTATION_AGENT_NAME al lanzar claude
//   3. ~/.config/agentation/nombres.json: { "/ruta/del/proyecto": "Nombre" } (gana la ruta más larga)
//   4. la carpeta donde se abrió la sesión
// Se decide la primera vez que se ve la sesión y no cambia si después hace cd a otra carpeta.

import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join } from "node:path";
import { reactPage } from "../../packages/workspaces/react-page.mjs";

const ENDPOINT = process.env.AGENTATION_ENDPOINT ?? "http://localhost:4747";
const REQUEST_TIMEOUT_MS = 1500;
const AGENT_URL_PREFIX = "claude-agent://";
const PRESENCE_COMMENT = "__presence__";
const ANY_AGENT = "*";
const CONTEXT_MAX_CHARS = 4000;
const DETAIL_ATTRIBUTES = [
  "cambiosEnPagina",
  "react-scan",
  "rendimiento",
  "referenciasDiseno",
  "plantillaCss",
];
const NAMES_FILE = join(homedir(), ".config", "agentation", "nombres.json");
const SESSIONS_FILE = join(homedir(), ".cache", "agentation", "sesiones.json");
const SESSION_NAMES_DIR = join(homedir(), ".cache", "agentation", "nombres-sesion");
const RENAME_COMMAND = /^\/nombre-sesion\s+(.+)$/s;
const ANNOTATION_ID_PATTERN = /^[a-z0-9-]+$/;
const MOCKUP_FILES_DIR = join(homedir(), ".cache", "agentation", "mockups");
const SCRIPT_PATH = "~/.local/bin/agentation-presence.mjs";
const DESIGN_CONFIG_FILE = join(homedir(), ".config", "agentation", "diseno.json");
const COMPONENTS_DIR = join(homedir(), ".cache", "agentation", "componentes");
const MAX_LISTED_COMPONENTS = 40;
const KITS_URL = process.env.AGENTATION_KITS_URL ?? "http://localhost:4330/__react-scan/kits";
const KITS_TIMEOUT_MS = 1500;
// Which kit a request gets by its kind, when the user didn't pick one.
const KIT_TYPE_BY_REQUEST = { mockup: "mockup", rendimiento: "rendimiento", bug: "bug" };

const readJsonFile = (filePath) => {
  try {
    return JSON.parse(readFileSync(filePath, "utf8"));
  } catch {
    return {};
  }
};

// Written aside and renamed in place: another session's hook may be reading the file at that very moment.
const writeJsonFile = (filePath, value) => {
  mkdirSync(dirname(filePath), { recursive: true });
  const temporaryPath = `${filePath}.${process.pid}.tmp`;
  writeFileSync(temporaryPath, `${JSON.stringify(value, null, 2)}\n`);
  renameSync(temporaryPath, filePath);
};

const normalizePath = (configuredPath) =>
  configuredPath.replace(/^~(?=\/|$)/, homedir()).replace(/\/+$/, "");

const findConfiguredName = (projectPath) => {
  const [bestMatch] = Object.entries(readJsonFile(NAMES_FILE))
    .map(([configuredPath, configuredName]) => [normalizePath(configuredPath), configuredName])
    .filter(
      ([configuredPath]) =>
        projectPath === configuredPath || projectPath.startsWith(`${configuredPath}/`),
    )
    .sort(([first], [second]) => second.length - first.length);
  return bestMatch?.[1] ?? null;
};

// One file per session: every hook of every open session runs this script, and a single shared file
// had them overwrite each other until a session lost its name and fell back to its current folder.
const sessionNameFile = (sessionId) =>
  join(SESSION_NAMES_DIR, `${sessionId.replace(/[^\w-]/g, "_")}.json`);

const RENAME_IN_TRANSCRIPT =
  /<command-name>\/nombre-sesion<\/command-name>\\n<command-args>([^<]+)<\/command-args>/g;

// A name chosen with /nombre-sesion is also in the transcript, so a lost one can still be recovered.
const readNameFromTranscript = (transcriptPath) => {
  if (!transcriptPath || !existsSync(transcriptPath)) return null;
  try {
    const renames = [...readFileSync(transcriptPath, "utf8").matchAll(RENAME_IN_TRANSCRIPT)];
    return renames.at(-1)?.[1].trim() || null;
  } catch {
    return null;
  }
};

const readLegacySessionName = (sessionId) => readJsonFile(SESSIONS_FILE)[sessionId]?.nombre ?? null;

const readSessionName = (sessionId) =>
  readJsonFile(sessionNameFile(sessionId)).nombre ?? readLegacySessionName(sessionId);

const rememberSessionName = (sessionId, agentName) => {
  if (readJsonFile(sessionNameFile(sessionId)).nombre === agentName) return;
  writeJsonFile(sessionNameFile(sessionId), { nombre: agentName, desde: new Date().toISOString() });
};

const resolveAgentName = (hookInput) => {
  const sessionId = hookInput.session_id;
  const previousName = sessionId
    ? (readJsonFile(sessionNameFile(sessionId)).nombre ??
      readNameFromTranscript(hookInput.transcript_path) ??
      readLegacySessionName(sessionId))
    : null;
  const renameMatch =
    hookInput.hook_event_name === "UserPromptSubmit"
      ? RENAME_COMMAND.exec((hookInput.prompt ?? "").trim())
      : null;
  const requestedName = renameMatch?.[1].trim().replace(/\s+/g, " ");
  const agentName =
    requestedName ||
    previousName ||
    process.env.AGENTATION_AGENT_NAME ||
    findConfiguredName(hookInput.cwd || process.cwd()) ||
    basename(hookInput.cwd || process.cwd());
  if (sessionId) rememberSessionName(sessionId, agentName);
  return {
    agentName,
    previousName,
    isRenameCommand: Boolean(requestedName),
    wasRenamed: Boolean(requestedName) && requestedName !== previousName,
  };
};

const readStdin = async () => {
  let rawInput = "";
  for await (const chunk of process.stdin) rawInput += chunk;
  try {
    return JSON.parse(rawInput || "{}");
  } catch {
    return {};
  }
};

const request = async (path, init = {}) => {
  const response = await fetch(`${ENDPOINT}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...init.headers },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Agentation ${response.status} en ${path}`);
  return response.json();
};

const findOrCreateAgentSession = async (agentName) => {
  const agentUrl = `${AGENT_URL_PREFIX}${agentName}`;
  const sessions = await request("/sessions");
  return (
    sessions.find((session) => session.url === agentUrl) ??
    (await request("/sessions", { method: "POST", body: JSON.stringify({ url: agentUrl }) }))
  );
};

const touchPresence = async (agentSession, sessionId) => {
  const sessionDetail = await request(`/sessions/${agentSession.id}`);
  const presence = (sessionDetail.annotations ?? []).find(
    (annotation) => annotation.comment === PRESENCE_COMMENT,
  );
  const presenceAttributes = { latido: new Date().toISOString(), sesionClaude: sessionId ?? "" };
  if (presence) {
    await request(`/annotations/${presence.id}`, {
      method: "PATCH",
      body: JSON.stringify({ attributes: { ...presence.attributes, ...presenceAttributes } }),
    });
    return;
  }
  await request(`/sessions/${agentSession.id}/annotations`, {
    method: "POST",
    body: JSON.stringify({
      comment: PRESENCE_COMMENT,
      element: "presence",
      elementPath: "agent",
      x: 0,
      y: 0,
      timestamp: Date.now(),
      attributes: presenceAttributes,
    }),
  });
};

const truncate = (text, maxChars) =>
  text.length > maxChars ? `${text.slice(0, maxChars)}\n…(recortado)` : text;

const saveMockupFiles = (annotation) => {
  const annotationDir = join(MOCKUP_FILES_DIR, annotation.id);
  mkdirSync(annotationDir, { recursive: true });
  const savedFiles = [];
  const componentHtml = annotation.attributes?.htmlComponente;
  if (componentHtml) {
    const htmlPath = join(annotationDir, "componente.html");
    writeFileSync(htmlPath, componentHtml);
    savedFiles.push(`HTML del componente con el CSS de la página: ${htmlPath}`);
  }
  const captureMatch = /^data:image\/(\w+);base64,(.+)$/s.exec(
    annotation.attributes?.capturaAntes ?? "",
  );
  if (captureMatch) {
    const capturePath = join(annotationDir, `captura.${captureMatch[1]}`);
    writeFileSync(capturePath, Buffer.from(captureMatch[2], "base64"));
    savedFiles.push(`Captura de cómo se ve hoy (ábrela con Read): ${capturePath}`);
  }
  return savedFiles;
};

const formatMockupRequest = (annotation) => {
  const mockupMode = annotation.attributes?.modoMockup ?? "variantes";
  const reference = annotation.attributes?.referenciaMobbin;
  return [
    `**Tipo:** pedido de MOCKUP · modo \`${mockupMode}\` · id \`${annotation.id}\`. No toques el código del proyecto.`,
    `**Cómo resolverlo:** usa el comando \`mockup\` (herramienta Skill, nombre "mockup") con el id \`${annotation.id}\`. Tiene el proceso completo: estilo del usuario, skills, Mobbin, entrega y registro en el historial.`,
    reference && `**Referencia de Mobbin:** "${reference}"`,
    annotation.attributes?.mockupAnterior &&
      `**Es una nueva versión:** parte del mockup anterior (ábrelo con Read: ${annotation.attributes.mockupAnterior}). Aplica solo lo que pide y conserva el resto.`,
    annotation.attributes?.tokensDiseno &&
      `**Tokens de diseño de la página (úsalos tal cual):**\n${truncate(annotation.attributes.tokensDiseno, CONTEXT_MAX_CHARS)}`,
    ...saveMockupFiles(annotation).map((savedFile) => `- ${savedFile}`),
  ]
    .filter(Boolean)
    .join("\n");
};

// For Claude Design: the session builds the design in claude.ai/design (an Artifact of the Design type) and
// closes the request with its link, which the lens island offers to open.
const formatClaudeDesignRequest = (annotation) =>
  [
    `**Tipo:** pedido para CLAUDE DESIGN · id \`${annotation.id}\`. No toques el código del proyecto.`,
    '**Cómo resolverlo:** crea el diseño en claude.ai/design. Llama a la herramienta Artifact con `action: "quickstart"` e `intent: "design"`, crea el Artifact desde el tipo Design que te indique (con el sistema de diseño que corresponda) y llénalo siguiendo sus instrucciones. Parte de lo que hay hoy: la captura, el HTML del componente y los tokens de abajo; si el pedido es de la página entera, usa la URL de la página.',
    `**Al terminar:** resuélvelo con \`node ~/.local/bin/agentation-presence.mjs resolver ${annotation.id} --resumen "<qué armaste, en una línea>" --enlace <url del Artifact>\`. El link aparece en la isla del lens para abrirlo.`,
    annotation.attributes?.tokensDiseno &&
      `**Tokens de diseño de la página (úsalos tal cual):**\n${truncate(annotation.attributes.tokensDiseno, CONTEXT_MAX_CHARS)}`,
    ...saveMockupFiles(annotation).map((savedFile) => `- ${savedFile}`),
  ]
    .filter(Boolean)
    .join("\n");

const formatRecording = (annotation) => {
  let framePaths = [];
  try {
    framePaths = JSON.parse(annotation.attributes?.grabacionFotogramas ?? "[]");
  } catch {
    framePaths = [];
  }
  return [
    `**Tipo:** grabación de pantalla de ${annotation.attributes?.grabacionDuracion ?? "?"} s (ventana ${annotation.attributes?.grabacionViewport ?? "?"}).`,
    `**Video:** ${annotation.attributes?.grabacionArchivo ?? annotation.attributes?.grabacionUrl ?? "(sin archivo)"}`,
    framePaths.length &&
      `**Fotogramas (ábrelos con Read, en orden, para ver qué pasó):**\n${framePaths.map((framePath) => `- ${framePath}`).join("\n")}`,
    annotation.attributes?.grabacionPasos &&
      `**Pasos que hizo el usuario (segundo · acción):**\n${annotation.attributes.grabacionPasos}`,
  ]
    .filter(Boolean)
    .join("\n");
};

const formatMockupImplementation = (annotation) =>
  [
    `**Tipo:** pasar al código un mockup aprobado: ${annotation.attributes?.enlaceMockup ?? "(sin link)"}`,
    annotation.attributes?.archivoMockup
      ? `Lee el mockup con Read: ${annotation.attributes.archivoMockup}`
      : "Lee el mockup desde el link (si es un Artifact, con Artifact read).",
    "Implementa en el componente real lo que pide el pedido, respetando las convenciones del repo.",
  ].join("\n");

const THREAD_CONTEXT_MAX_MESSAGES = 12;

const formatThread = (annotation) => {
  const thread = annotation.thread ?? [];
  if (!thread.length) return null;
  const threadLines = thread
    .slice(-THREAD_CONTEXT_MAX_MESSAGES)
    .map((message) => `- ${message.role === "human" ? "Usuario" : "Claude"}: ${message.content}`);
  return [
    annotation.attributes?.respuestaEnHilo
      ? "**El usuario te respondió en el hilo.** Lee su último mensaje y sigue desde ahí (si ya estaba resuelta, la reabrió para esto):"
      : "**Hilo de conversación:**",
    ...threadLines,
  ].join("\n");
};

// Kits live in the lens's database; if the lens server is down, requests go out without one.
let loadedKits = [];

const loadKits = async () => {
  try {
    const response = await fetch(KITS_URL, { signal: AbortSignal.timeout(KITS_TIMEOUT_MS) });
    if (response.ok) loadedKits = (await response.json()).kits ?? [];
  } catch {
    loadedKits = [];
  }
};

// Skills tied to a project (by page origin) in the lens: added to every request from that site.
const projectSkills = new Map();
const originOf = (url) => {
  try {
    return new URL(url).origin;
  } catch {
    return "";
  }
};
const loadProjectSkills = async (annotations) => {
  const origins = [...new Set(annotations.map((annotation) => originOf(annotation.url)).filter(Boolean))];
  await Promise.all(
    origins.map(async (origin) => {
      try {
        const response = await fetch(`${KITS_URL}/proyecto?origen=${encodeURIComponent(origin)}`, { signal: AbortSignal.timeout(KITS_TIMEOUT_MS) });
        if (response.ok) projectSkills.set(origin, (await response.json()).skills ?? []);
      } catch {}
    }),
  );
};

// Every step of a request goes to the lens's database too (estado + history), so its whole life is in one place.
const recordRequestState = async (annotation, state, note) => {
  try {
    await fetch(`${KITS_URL}/pedidos/${encodeURIComponent(annotation.id)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        estado: state,
        tipo: annotation.attributes?.tipo ?? "",
        agente: annotation.attributes?.tomadoPor ?? "",
        pagina: annotation.url ?? "",
        mockupOrigen: annotation.attributes?.mockupOrigen ?? "",
        ...(note ? { nota: note } : {}),
      }),
      signal: AbortSignal.timeout(KITS_TIMEOUT_MS),
    });
  } catch {}
};

const findKit = (annotation) => {
  const chosenKitId = annotation.attributes?.kitId;
  if (chosenKitId) return loadedKits.find((kit) => kit.id === chosenKitId) ?? null;
  const kitType = KIT_TYPE_BY_REQUEST[annotation.attributes?.tipo] ?? "pedido";
  return loadedKits.find((kit) => kit.tipo === kitType) ?? null;
};

const formatKit = (kit, annotation) => {
  const extraSkills = annotation?.attributes?.skillsProyecto === "no" ? [] : ((annotation && projectSkills.get(originOf(annotation.url))) ?? []);
  // Skills picked by hand when sending (Extraer feature): they replace the kit's own list.
  const chosenSkills = annotation?.attributes?.skills;
  const kitSkills = typeof chosenSkills === "string" ? chosenSkills.split(",").filter(Boolean) : (kit?.skills ?? []);
  if (!kit && !extraSkills.length && !kitSkills.length) return null;
  kit ??= { nombre: "Proyecto", skills: [], comandos: [], agente: "", prompt: "" };
  const skills = [...new Set([...kitSkills, ...extraSkills])];
  const lines = [
    skills.length &&
      `- Antes de empezar, carga estas skills con la herramienta Skill: ${skills.map((skill) => `\`${skill}\``).join(", ")}.${extraSkills.length ? ` (${extraSkills.map((skill) => `\`${skill}\``).join(", ")} ${extraSkills.length === 1 ? "es del" : "son del"} proyecto.)` : ""}`,
    kit.comandos.length &&
      `- Sigue ${kit.comandos.map((command) => `el comando \`/${command}\` (~/.claude/commands/${command}.md)`).join(" y ")}.`,
    kit.agente && `- Delega el trabajo en el agente \`${kit.agente}\` (herramienta Agent, subagent_type \`${kit.agente}\`).`,
    kit.prompt.trim() && `- Indicaciones: ${kit.prompt.trim()}`,
    kit.pantallas?.length &&
      [
        "- Pantallas de referencia (mobbin-clone-pro; ábrelas con Read y úsalas de inspiración, sin copiarlas):",
        ...kit.pantallas.map((screen) => `  - ${screen.app} · ${screen.titulo} · ${screen.imagen}`),
      ].join("\n"),
    kit.pantallasAuto &&
      "- Antes de diseñar, busca tú 2 a 4 pantallas de referencia para este pedido en mobbin-clone-pro (mcp__mobbin-pro__search_screens con palabras del pedido y del tipo de pantalla; míralas con mcp__mobbin-pro__get_screen). Úsalas de inspiración, sin copiarlas, y nombra en el resumen cuáles usaste.",
  ].filter(Boolean);
  return lines.length ? [`**Kit: ${kit.nombre}**`, ...lines].join("\n") : null;
};

// The icon library: saved on the annotation, the kit's, or the current default for older ones.
const formatIconLibrary = (annotation) => {
  if (annotation.attributes?.iconos) return `**Iconos:** ${annotation.attributes.iconos}`;
  const kitIcons = findKit(annotation)?.iconos;
  if (kitIcons)
    return `**Iconos:** ${kitIcons}. Búscalos con mcp__mobbin-pro__search_icons y pega el SVG de mcp__mobbin-pro__get_icon; nada de emojis ni de otra librería.`;
  const iconChoice = readJsonFile(DESIGN_CONFIG_FILE)?.iconos;
  if (!iconChoice?.set) return null;
  return `**Iconos:** ${iconChoice.nombre} (set \`${iconChoice.set}\`, estilo \`${iconChoice.estilo}\`). Búscalos con mcp__mobbin-pro__search_icons y pega el SVG de mcp__mobbin-pro__get_icon; nada de emojis ni de otra librería.`;
};

const formatAnnotation = (annotation, index) =>
  [
    `### ${index + 1}. ${annotation.element ?? "(elemento)"} — id \`${annotation.id}\``,
    `**Página:** ${annotation.url ?? "?"}`,
    `**Ruta:** ${annotation.elementPath ?? "?"}`,
    annotation.sourceFile && `**Fuente:** ${annotation.sourceFile}`,
    annotation.reactComponents && `**React:** ${annotation.reactComponents}`,
    annotation.computedStyles && `**Estilos computados:** ${annotation.computedStyles}`,
    annotation.attributes?.prioridad &&
      annotation.attributes.prioridad !== "normal" &&
      `**Prioridad:** ${annotation.attributes.prioridad.toUpperCase()}${annotation.attributes.prioridad === "urgente" ? " (hazla primero)" : ""}`,
    annotation.attributes?.etiquetas && `**Etiquetas:** ${annotation.attributes.etiquetas}`,
    `**Pedido:** ${annotation.comment ?? ""}`,
    formatThread(annotation),
    formatKit(findKit(annotation), annotation),
    formatIconLibrary(annotation),
    annotation.attributes?.tipo === "mockup" && formatMockupRequest(annotation),
    annotation.attributes?.tipo === "claude-design" && formatClaudeDesignRequest(annotation),
    annotation.attributes?.tipo === "implementar-mockup" && formatMockupImplementation(annotation),
    annotation.attributes?.tipo === "grabacion" && formatRecording(annotation),
    annotation.attributes?.tipo === "captura" &&
      `**Captura de pantalla (ábrela con Read):** ${annotation.attributes?.capturaArchivo ?? annotation.attributes?.capturaUrl}`,
    ...DETAIL_ATTRIBUTES.map(
      (attributeName) =>
        annotation.attributes?.[attributeName] &&
        `\n${truncate(annotation.attributes[attributeName], CONTEXT_MAX_CHARS)}`,
    ),
  ]
    .filter(Boolean)
    .join("\n");

const ACTIVITY_LOG_MAX_ENTRIES = 12;
const ACTIVITY_TEXT_MAX_CHARS = 90;

const readActivityLog = (annotation) => {
  try {
    const activityLog = JSON.parse(annotation.attributes?.actividadLog ?? "[]");
    return Array.isArray(activityLog) ? activityLog : [];
  } catch {
    return [];
  }
};

const countLines = (text) => (typeof text === "string" && text ? text.split("\n").length : 0);

// Lines added and removed by an edit, so the island can show "+12 −3" next to the file.
const describeLineChange = (hookInput) => {
  const toolInput = hookInput.tool_input ?? {};
  if (hookInput.tool_name === "Edit")
    return { mas: countLines(toolInput.new_string), menos: countLines(toolInput.old_string) };
  if (hookInput.tool_name === "MultiEdit")
    return (toolInput.edits ?? []).reduce(
      (total, edit) => ({
        mas: total.mas + countLines(edit.new_string),
        menos: total.menos + countLines(edit.old_string),
      }),
      { mas: 0, menos: 0 },
    );
  if (hookInput.tool_name === "Write") return { mas: countLines(toolInput.content), menos: 0 };
  return null;
};

const buildActivityAttributes = (annotation, activityText, change = null) => {
  const text =
    activityText.length > ACTIVITY_TEXT_MAX_CHARS
      ? `${activityText.slice(0, ACTIVITY_TEXT_MAX_CHARS)}…`
      : activityText;
  const previousLog = readActivityLog(annotation);
  const lastEntry = previousLog.at(-1);
  const entry = { texto: text, en: new Date().toISOString() };
  if (change) Object.assign(entry, change);
  // Repeated edits of one file stay one step and add up their lines.
  const activityLog =
    lastEntry?.texto === text
      ? change
        ? [
            ...previousLog.slice(0, -1),
            {
              ...lastEntry,
              mas: (lastEntry.mas ?? 0) + change.mas,
              menos: (lastEntry.menos ?? 0) + change.menos,
            },
          ]
        : previousLog
      : [...previousLog, entry].slice(-ACTIVITY_LOG_MAX_ENTRIES);
  return {
    actividad: text,
    actividadEn: new Date().toISOString(),
    actividadLog: JSON.stringify(activityLog),
  };
};

const shortPath = (filePath) =>
  filePath ? String(filePath).split("/").slice(-2).join("/") : "un archivo";

const describeToolUse = (hookInput) => {
  const toolName = hookInput.tool_name ?? "";
  const toolInput = hookInput.tool_input ?? {};
  if (["Edit", "MultiEdit", "Write", "NotebookEdit"].includes(toolName))
    return `Editando ${shortPath(toolInput.file_path)}`;
  if (toolName === "Read") return `Leyendo ${shortPath(toolInput.file_path)}`;
  if (toolName === "Bash")
    return `Ejecutando: ${toolInput.description || toolInput.command || "un comando"}`;
  if (["Grep", "Glob"].includes(toolName)) return `Buscando ${toolInput.pattern ?? "en el código"}`;
  if (toolName === "Skill") return `Usando la skill ${toolInput.skill ?? ""}`.trim();
  if (toolName === "Agent" || toolName === "Task")
    return `Delegando: ${toolInput.description ?? "una subtarea"}`;
  if (toolName === "Artifact") return "Publicando el mockup";
  if (toolName === "WebFetch" || toolName === "WebSearch") return "Buscando en la web";
  if (toolName.startsWith("mcp__mobbin")) return "Buscando referencias en Mobbin";
  if (toolName.startsWith("mcp__agentation")) return null;
  if (toolName.startsWith("mcp__")) return `Usando ${toolName.split("__").slice(1).join(" · ")}`;
  return toolName ? `Usando ${toolName}` : null;
};

const recordActivity = async (agentName, activityText, change = null) => {
  const { annotations = [] } = await request("/pending");
  const myAnnotations = annotations.filter(
    (annotation) =>
      annotation.comment !== PRESENCE_COMMENT && annotation.attributes?.tomadoPor === agentName,
  );
  await Promise.all(
    myAnnotations.map((annotation) =>
      request(`/annotations/${annotation.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          attributes: {
            ...annotation.attributes,
            estado: "trabajando",
            ...buildActivityAttributes(annotation, activityText, change),
          },
        }),
      }),
    ),
  );
};

const isQueued = (annotation) => annotation.attributes?.modoEnvio === "cola";

const readSentTime = (annotation) =>
  Date.parse(annotation.attributes?.enviadoEn ?? annotation.createdAt ?? "") || 0;

// Immediate ones always go; queued ones wait until the session is idle and enter one at a time, oldest first.
const PRIORITY_RANKS = { normal: 0, alta: 1, urgente: 2 };

const readPriorityRank = (annotation) => PRIORITY_RANKS[annotation.attributes?.prioridad] ?? 0;

const claimAnnotations = async (agentName, { queuedLimit = 0 } = {}) => {
  const { annotations = [] } = await request("/pending");
  const sentToMe = annotations.filter((annotation) => {
    const destination = annotation.attributes?.destino;
    return (
      annotation.comment !== PRESENCE_COMMENT &&
      (destination === agentName || destination === ANY_AGENT) &&
      !annotation.attributes?.tomadoPor
    );
  });
  const byPriorityThenTime = (first, second) =>
    readPriorityRank(second) - readPriorityRank(first) ||
    readSentTime(first) - readSentTime(second);
  const immediateAnnotations = sentToMe
    .filter((annotation) => !isQueued(annotation))
    .sort(byPriorityThenTime);
  const queuedAnnotations = sentToMe.filter(isQueued).sort(byPriorityThenTime);
  const annotationsToClaim = immediateAnnotations.length
    ? immediateAnnotations
    : queuedAnnotations.slice(0, queuedLimit);
  const claimResults = await Promise.all(
    annotationsToClaim.map(async (annotation) => {
      await request(`/annotations/${annotation.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          attributes: {
            ...annotation.attributes,
            tomadoPor: agentName,
            estado: "trabajando",
            ...buildActivityAttributes(annotation, "Leyendo el pedido"),
          },
        }),
      });
      const claimedAnnotation = await request(`/annotations/${annotation.id}`);
      return claimedAnnotation.attributes?.tomadoPor === agentName ? annotation : null;
    }),
  );
  const claimedAnnotations = claimResults.filter(Boolean);
  if (claimedAnnotations.length) {
    await Promise.all([loadKits(), loadProjectSkills(claimedAnnotations)]);
    await Promise.all(
      claimedAnnotations.map((annotation) =>
        recordRequestState({ ...annotation, attributes: { ...annotation.attributes, tomadoPor: agentName } }, "tomado"),
      ),
    );
  }
  return claimedAnnotations;
};

const CONTEXT_INTROS = {
  mensaje: (count) =>
    `El usuario te mandó ${count} anotación(es) desde react-scan. Trátalas como pedidos de cambio de UI, además de lo que escribió en este mensaje.`,
  esperando: (count) =>
    `El usuario te mandó ${count} anotación(es) desde react-scan mientras esperabas. Ponte a trabajar en ellas ahora, sin esperar otro mensaje.`,
  trabajando: (count) =>
    `Mientras trabajabas, el usuario te mandó ${count} anotación(es) nueva(s) desde react-scan para hacer YA. Termina el paso en el que estás, resuélvelas y después sigue con lo que venías haciendo.`,
};

const readOrigin = (url) => {
  try {
    return new URL(url).origin;
  } catch {
    return "";
  }
};

// Components the user saved in the lens gallery for the same app, so new UI reuses them instead of reinventing them.
const formatComponentGallery = (annotations) => {
  if (!existsSync(COMPONENTS_DIR)) return null;
  const origins = new Set(
    annotations.map((annotation) => readOrigin(annotation.url ?? "")).filter(Boolean),
  );
  const savedComponents = readdirSync(COMPONENTS_DIR)
    .sort()
    .reverse()
    .map((componentId) => ({
      componentId,
      record: readJsonFile(join(COMPONENTS_DIR, componentId, "meta.json")),
    }))
    .filter(
      ({ record }) =>
        record.titulo && (!origins.size || origins.has(readOrigin(record.pagina ?? ""))),
    )
    .slice(0, MAX_LISTED_COMPONENTS);
  if (!savedComponents.length) return null;
  const byCategory = new Map();
  for (const savedComponent of savedComponents) {
    const category = savedComponent.record.categoria || "Sin categoría";
    byCategory.set(category, [...(byCategory.get(category) ?? []), savedComponent]);
  }
  return [
    "### Galería de componentes del usuario",
    "Son piezas que el usuario guardó como referencia de esta app. Si el pedido necesita algo parecido, reutiliza ese componente (o su estilo) en vez de inventar uno nuevo. El HTML con su CSS está en el archivo indicado: ábrelo con Read si lo necesitas.",
    ...[...byCategory.entries()].flatMap(([category, components]) => [
      `- **${category}:**`,
      ...components.map(
        ({ componentId, record }) =>
          `  - ${record.titulo}${record.componente ? ` (<${record.componente}>)` : ""}${record.notas ? ` — ${record.notas}` : ""} · ${join(COMPONENTS_DIR, componentId, "componente.html")}`,
      ),
    ]),
  ].join("\n");
};

const buildContext = (agentName, annotations, arrival = "mensaje") =>
  [
    `## Anotaciones de Agentation enviadas a esta sesión (${agentName})`,
    CONTEXT_INTROS[arrival](annotations.length),
    `Para cada una: haz lo que pide y después márcala resuelta con \`node ${SCRIPT_PATH} resolver <id> --resumen "<lo que hiciste, en una línea>"\` (el resumen aparece en react-scan). Si no la puedes hacer, explícalo y déjala abierta.`,
    `Si necesitas preguntarle algo o avisarle algo sin cerrarla, escríbele en el hilo con \`node ${SCRIPT_PATH} responder <id> "<mensaje>"\`: lo ve en react-scan y su respuesta te llega sola. Si la respuesta es elegir entre alternativas, agrega \`--opciones "Opción A|Opción B|Opción C"\` y le aparecen como botones.`,
    "",
    annotations.map(formatAnnotation).join("\n\n"),
    formatComponentGallery(annotations),
  ]
    .filter((line) => line !== null)
    .join("\n");

const removePresenceOf = async (agentName, sessionId) => {
  const sessions = await request("/sessions");
  const agentSession = sessions.find(
    (session) => session.url === `${AGENT_URL_PREFIX}${agentName}`,
  );
  if (!agentSession) return;
  const sessionDetail = await request(`/sessions/${agentSession.id}`);
  const presence = (sessionDetail.annotations ?? []).find(
    (annotation) =>
      annotation.comment === PRESENCE_COMMENT && annotation.attributes?.sesionClaude === sessionId,
  );
  if (presence) await request(`/annotations/${presence.id}`, { method: "DELETE" });
};

const readFlag = (argumentList, flagName) => {
  const flagIndex = argumentList.indexOf(flagName);
  return flagIndex === -1 ? undefined : argumentList[flagIndex + 1];
};

const MOCKUPS_URL =
  process.env.AGENTATION_MOCKUPS_URL ?? "http://localhost:4330/__react-scan/mockups";

const writeMockupRecord = (annotationId, recordFields) => {
  const annotationDir = join(MOCKUP_FILES_DIR, annotationId);
  const mockupPath = join(annotationDir, "mockup.html");
  const reactSource = join(annotationDir, "mockup.tsx");
  // A React mockup gets the page that loads it (Lens Mockups' Vite compiles it, with hot reload).
  if (existsSync(reactSource) && !existsSync(mockupPath))
    writeFileSync(mockupPath, reactPage({ file: reactSource, title: recordFields.pedido || annotationId }));
  if (!existsSync(mockupPath))
    throw new Error(`No existe ${mockupPath} ni mockup.tsx: escribe ahí el mockup antes de registrarlo`);
  const previousRecord = readJsonFile(join(annotationDir, "meta.json"));
  writeJsonFile(join(annotationDir, "meta.json"), {
    creado: new Date().toISOString(),
    ...previousRecord,
    ...recordFields,
    id: annotationId,
    estado: "listo",
  });
  return { mockupPath, mockupUrl: `${MOCKUPS_URL}/${annotationId}` };
};

const resolveFromCommandLine = async (argumentList) => {
  const annotationId = argumentList[0];
  if (!annotationId || !ANNOTATION_ID_PATTERN.test(annotationId)) {
    throw new Error(
      "Uso: agentation-presence.mjs resolver <id> [--resumen texto] [--enlace url] [--mockup]",
    );
  }
  const annotation = await request(`/annotations/${annotationId}`);
  const summary = readFlag(argumentList, "--resumen");
  const isMockup = argumentList.includes("--mockup");
  const mockupFiles = isMockup
    ? writeMockupRecord(annotationId, {
        pedido: annotation.comment ?? "",
        modo: annotation.attributes?.modoMockup ?? "variantes",
        elemento: annotation.element ?? "",
        ruta: annotation.elementPath ?? "",
        referencia: annotation.attributes?.referenciaMobbin,
        pagina: annotation.url,
        generadoPor: annotation.attributes?.tomadoPor ?? "sesión de Claude",
        carpeta: process.cwd(),
      })
    : null;
  const link = mockupFiles?.mockupUrl ?? readFlag(argumentList, "--enlace");
  await request(`/annotations/${annotationId}`, {
    method: "PATCH",
    body: JSON.stringify({
      status: "resolved",
      attributes: {
        ...annotation.attributes,
        estado: undefined,
        ...buildActivityAttributes(annotation, "Terminado"),
        ...(summary && { resumen: summary }),
        ...(link && { enlaceMockup: link }),
        ...(mockupFiles && { archivoMockup: mockupFiles.mockupPath }),
        respuestaEnHilo: undefined,
      },
    }),
  });
  await recordRequestState(annotation, "listo", summary);
  if (summary) await postAgentMessage(annotationId, link ? `${summary}\n${link}` : summary);
  process.stdout.write(`Anotación ${annotationId} resuelta.${link ? ` Mockup: ${link}` : ""}\n`);
};

const postAgentMessage = (annotationId, content) =>
  request(`/annotations/${annotationId}/thread`, {
    method: "POST",
    body: JSON.stringify({ role: "agent", content }),
  });

const OPTIONS_FLAG = "--opciones";

// Options become buttons under the question in react-scan, like AskUserQuestion in the terminal.
const replyFromCommandLine = async (argumentList) => {
  const optionsIndex = argumentList.indexOf(OPTIONS_FLAG);
  const messageArguments = optionsIndex === -1 ? argumentList : argumentList.slice(0, optionsIndex);
  const [annotationId, ...messageParts] = messageArguments;
  const content = messageParts.join(" ").trim();
  if (!annotationId || !ANNOTATION_ID_PATTERN.test(annotationId) || !content) {
    throw new Error(
      'Uso: agentation-presence.mjs responder <id> "mensaje" [--opciones "opción 1|opción 2|opción 3"]',
    );
  }
  const options = (readFlag(argumentList, OPTIONS_FLAG) ?? "")
    .split("|")
    .map((option) => option.trim())
    .filter(Boolean);
  await postAgentMessage(annotationId, content);
  const annotation = await request(`/annotations/${annotationId}`);
  await recordRequestState(annotation, "respondido", content.slice(0, 200));
  await request(`/annotations/${annotationId}`, {
    method: "PATCH",
    body: JSON.stringify({
      attributes: {
        ...annotation.attributes,
        opcionesPregunta: options.length ? JSON.stringify(options) : "",
      },
    }),
  });
  process.stdout.write(
    `Mensaje enviado al hilo de ${annotationId}${options.length ? ` con ${options.length} opciones` : ""}.\n`,
  );
};

const registerFromCommandLine = (argumentList) => {
  const mockupId = argumentList[0];
  if (!mockupId || !ANNOTATION_ID_PATTERN.test(mockupId)) {
    throw new Error(
      "Uso: agentation-presence.mjs registrar <id> --pedido texto [--modo variantes]",
    );
  }
  const { mockupUrl } = writeMockupRecord(mockupId, {
    pedido: readFlag(argumentList, "--pedido") ?? "",
    modo: readFlag(argumentList, "--modo") ?? "variantes",
    elemento: "",
    ruta: "",
    generadoPor: "sesión de Claude",
    carpeta: process.cwd(),
  });
  process.stdout.write(`Mockup registrado en el historial: ${mockupUrl}\n`);
};

const LISTENERS_DIR = join(homedir(), ".cache", "agentation", "escuchas");
const LISTEN_POLL_MS = 3000;
const LISTEN_HEARTBEAT_MS = 30_000;
const LISTEN_MAX_MS = 7 * 24 * 60 * 60 * 1000;
const WAKE_EXIT_CODE = 2;
const BUSY_OWNER = "ocupada";

const listenerFile = (sessionId) =>
  join(LISTENERS_DIR, `${sessionId.replace(/[^\w-]/g, "_")}.json`);

const writeListenerOwner = (sessionId, owner) => {
  if (sessionId) writeJsonFile(listenerFile(sessionId), { owner, desde: new Date().toISOString() });
};

const readListenerOwner = (sessionId) => readJsonFile(listenerFile(sessionId)).owner;

const wait = (durationMs) => new Promise((resolve) => setTimeout(resolve, durationMs));

// Runs in the background after each turn (asyncRewake hook): exit code 2 wakes the session with stderr as the message.
const listenForAnnotations = async () => {
  const hookInput = await readStdin();
  const sessionId = hookInput.session_id;
  if (!sessionId) return;
  const { agentName: initialName } = resolveAgentName(hookInput);
  const listenerOwner = String(process.pid);
  writeListenerOwner(sessionId, listenerOwner);
  const startedAt = Date.now();
  let lastHeartbeatAt = 0;
  while (Date.now() - startedAt < LISTEN_MAX_MS) {
    if (readListenerOwner(sessionId) !== listenerOwner) return;
    // The session can be renamed while it waits (/nombre-sesion or by hand), so follow the current name.
    const agentName = readSessionName(sessionId) ?? initialName;
    try {
      if (Date.now() - lastHeartbeatAt >= LISTEN_HEARTBEAT_MS) {
        await touchPresence(await findOrCreateAgentSession(agentName), sessionId);
        lastHeartbeatAt = Date.now();
      }
      const claimed = await claimAnnotations(agentName, { queuedLimit: 1 });
      if (claimed.length) {
        writeListenerOwner(sessionId, BUSY_OWNER);
        process.stderr.write(buildContext(agentName, claimed, "esperando"));
        process.exitCode = WAKE_EXIT_CODE;
        return;
      }
    } catch {
      // The Agentation server may be down for a while; keep listening.
    }
    await wait(LISTEN_POLL_MS);
  }
};

// Runs after every tool call: annotations sent with "Enviar" reach a busy session at its next step.
const deliverWhileWorking = async (hookInput) => {
  if (!hookInput.session_id) return;
  const agentName = readSessionName(hookInput.session_id);
  if (!agentName) return;
  const activityText = describeToolUse(hookInput);
  if (activityText)
    await recordActivity(agentName, activityText, describeLineChange(hookInput)).catch(() => {});
  const claimed = await claimAnnotations(agentName);
  if (!claimed.length) return;
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PostToolUse",
        additionalContext: buildContext(agentName, claimed, "trabajando"),
      },
    }),
  );
};

// What a session would receive for this real annotation if it went out now (with the kit and destination chosen).
const previewRequestFromCommandLine = async (argumentList) => {
  const annotationId = argumentList[0];
  if (!annotationId || !ANNOTATION_ID_PATTERN.test(annotationId)) {
    throw new Error("Uso: agentation-presence.mjs vista-pedido <id> [--kit id] [--destino nombre]");
  }
  const annotation = await request(`/annotations/${annotationId}`);
  const kitId = readFlag(argumentList, "--kit");
  const destination = readFlag(argumentList, "--destino") || annotation.attributes?.destino || "tu sesión";
  await Promise.all([loadKits(), loadProjectSkills([annotation])]);
  const previewAnnotation = kitId
    ? { ...annotation, attributes: { ...annotation.attributes, kitId } }
    : annotation;
  process.stdout.write(buildContext(destination, [previewAnnotation]));
};

// What a session receives for a request sent with this kit, for the preview in the lens's Kits tab.
const previewKitFromCommandLine = async ([kitId]) => {
  await loadKits();
  const kit = loadedKits.find((candidate) => candidate.id === kitId);
  if (!kit) throw new Error(`No existe el kit ${kitId}`);
  const sampleAnnotation = {
    id: "ejemplo",
    element: "(el elemento que anotes)",
    elementPath: "(su ruta en la página)",
    url: "(la página)",
    comment: "(lo que escribas en la anotación)",
    attributes: { kitId, ...(kit.tipo === "mockup" && { tipo: "mockup" }) },
  };
  process.stdout.write(buildContext("tu sesión", [sampleAnnotation]));
};

const main = async () => {
  const [commandName, ...commandArguments] = process.argv.slice(2);
  if (commandName === "resolver") {
    await resolveFromCommandLine(commandArguments);
    return;
  }
  if (commandName === "responder") {
    await replyFromCommandLine(commandArguments);
    return;
  }
  if (commandName === "registrar") {
    registerFromCommandLine(commandArguments);
    return;
  }
  if (commandName === "vista-pedido") {
    await previewRequestFromCommandLine(commandArguments);
    return;
  }
  if (commandName === "vista-kit") {
    await previewKitFromCommandLine(commandArguments);
    return;
  }
  if (commandName === "escuchar") {
    // Inside Lens Workspaces its own bridge delivers annotations; waiting here would keep the run open for hours.
    if (process.env.LENS_WORKSPACES === "1") return;
    await listenForAnnotations();
    return;
  }
  const hookInput = await readStdin();
  if (hookInput.hook_event_name === "PostToolUse") {
    await deliverWhileWorking(hookInput);
    return;
  }
  if (hookInput.hook_event_name === "UserPromptSubmit")
    writeListenerOwner(hookInput.session_id, BUSY_OWNER);
  const { agentName, previousName, isRenameCommand, wasRenamed } = resolveAgentName(hookInput);
  if (wasRenamed && previousName)
    await removePresenceOf(previousName, hookInput.session_id).catch(() => {});
  const agentSession = await findOrCreateAgentSession(agentName);
  await touchPresence(agentSession, hookInput.session_id);
  if (hookInput.hook_event_name !== "UserPromptSubmit" || isRenameCommand) return;
  const claimed = await claimAnnotations(agentName);
  if (!claimed.length) return;
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "UserPromptSubmit",
        additionalContext: buildContext(agentName, claimed),
      },
    }),
  );
};

main().catch((error) => {
  if (["resolver", "registrar", "responder", "vista-kit", "vista-pedido"].includes(process.argv[2])) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
});
