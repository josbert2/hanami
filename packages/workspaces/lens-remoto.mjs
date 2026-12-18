// Lens remoto: an MCP over HTTP on the local network, so the Claude of another PC (PC 2) can hand in what a person
// asked for while looking at a page with the lens. This side decides what it is: a spec or requirement becomes a task
// in Tareas (for the owner to review); a change becomes an Agentation annotation for the workspace linked to that page,
// so the bridge wakes it here and the annotation's thread carries the conversation (responder / ver_estado).
// A question (consultar) is answered on the spot by a read-only Claude in the project: code and SELECTs, no pedido.
// Plain JSON-RPC over POST (MCP Streamable HTTP without SSE), one bearer token per person.
import { randomBytes, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { homedir } from "node:os";
import { join } from "node:path";
import { query } from "@anthropic-ai/claude-agent-sdk";
import { agentNameFor } from "./agentation.mjs";
import { profileEnv } from "./profiles.mjs";
import { matchTareasSpace, tareasCreateTask, tareasSpaces, tareasTasks } from "./tareas.mjs";

const CONFIG_DIRECTORY = join(homedir(), ".config", "react-scan-lens");
const CONFIG_FILE = join(CONFIG_DIRECTORY, "lens-remoto.json");
const PEDIDOS_FILE = join(CONFIG_DIRECTORY, "lens-remoto-pedidos.json");
const DEFAULT_PORT = 4363;
const AGENTATION = process.env.AGENTATION_ENDPOINT ?? "http://localhost:4747";
const AGENTATION_TIMEOUT_MS = 3000;
const CLASSIFY_MODEL = "haiku";
const CLASSIFY_TIMEOUT_MS = 30_000;
const BODY_MAX_BYTES = 256 * 1024;
const TEXT_MAX_CHARS = 8000;
const LAST_MESSAGES = 8;
const WAIT_MAX_S = 110;
const WAIT_POLL_MS = 3000;
const TOKEN_MIN_CHARS = 32;
const ASK_MODEL = "sonnet";
const ASK_TIMEOUT_MS = 4 * 60_000;
const ASK_MAX_TURNS = 30;
const SERVER_INFO = { name: "lens-remoto", version: "0.1.0" };

const readJson = (file, fallback) => {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return fallback;
  }
};
const writeJson = (file, value) => {
  mkdirSync(CONFIG_DIRECTORY, { recursive: true });
  writeFileSync(`${file}.tmp`, JSON.stringify(value, null, 2), { mode: 0o600 });
  renameSync(`${file}.tmp`, file);
};

/** Created only when the file doesn't exist, with one token ("pc-2") to paste on the other PC. */
const createConfig = () => {
  if (existsSync(CONFIG_FILE)) return;
  writeJson(CONFIG_FILE, {
    puerto: DEFAULT_PORT,
    // workspace id used when the page's URL matches no workspace's devUrl
    workspacePorDefecto: null,
    // Tareas space per workspace id when the workspace isn't linked to one; "*" for the rest
    espacios: {},
    listaDeSpecs: "Specs desde el lens",
    tokens: [{ nombre: "pc-2", token: randomBytes(24).toString("base64url"), creado: new Date().toISOString() }],
  });
};
// null when the file is broken (a half-done hand edit): the server answers 503 instead of minting a new token
const readConfig = () => readJson(CONFIG_FILE, null);

const sameSecret = (given, expected) => {
  const a = Buffer.from(String(given));
  const b = Buffer.from(String(expected));
  return a.length === b.length && timingSafeEqual(a, b);
};
const whoIs = (request, config) => {
  const given = String(request.headers.authorization ?? "").replace(/^Bearer\s+/i, "");
  // an entry without a real token (hand-edited) never matches, or "Bearer undefined" would get in
  const valid = (config.tokens ?? []).filter((entry) => typeof entry.token === "string" && entry.token.length >= TOKEN_MIN_CHARS);
  return given ? (valid.find((entry) => sameSecret(given, entry.token)) ?? null) : null;
};

// "agentation": { "url", "token" } in lens-remoto.json sends the changes to another Agentation (a server's, behind a bearer
// token) instead of this PC's, so that server's Claude picks them up.
const agentation = async (path, init = {}) => {
  const remote = readConfig()?.agentation;
  const response = await fetch(`${remote?.url ?? AGENTATION}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...(remote?.token ? { Authorization: `Bearer ${remote.token}` } : {}), ...init.headers },
    signal: AbortSignal.timeout(AGENTATION_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Agentation respondió ${response.status} en ${path}`);
  return response.json();
};

const clip = (value) => String(value ?? "").trim().slice(0, TEXT_MAX_CHARS);
const originOf = (value) => {
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
};

// ---- deciding: spec or change ----

const CLASSIFY_PROMPT = [
  "Clasifica un pedido que hizo una persona mientras miraba una página web.",
  '- "cambio" (por defecto): pide que algo se haga o se arregle en la web, aunque sea una funcionalidad nueva o grande (agregar un filtro, una lógica, una pantalla, un botón; cambiar un texto, un color, un error). Se construye directo en el código.',
  '- "spec": sólo si pide explícitamente un documento y no construir: un spec, un requerimiento, un PRD, una historia de usuario, una propuesta o un plan para revisar antes. Si dice "agrega", "haz", "quiero que", "necesito que se vea", es "cambio".',
  '- "pregunta": sólo quiere saber algo y no pide cambiar nada (cuántos contactos hay, dónde está tal cosa, cómo funciona, qué datos tiene, qué se hizo).',
  'Responde SOLO con JSON: {"tipo": "spec" | "cambio" | "pregunta", "titulo": "título corto en imperativo, máximo 8 palabras, en español"}.',
].join("\n");

const SPEC_WORDS = /\b(spec|especificaci[oó]n|requerimiento|requisito|prd|historia de usuario|documenta|planifica|propuesta)\b/i;

const QUESTION = /^\s*¿|\?\s*$|^\s*(cu[aá]nt|d[oó]nde|c[oó]mo|qu[eé]|cu[aá]l|qui[eé]n)/i;
const CHANGE_WORDS = /\b(agrega|a[ñn]ade|cambia|haz|arregla|quita|saca|pon|crea|mueve|corrige)\b/i;
const guessKind = (pedido) => ({
  tipo: SPEC_WORDS.test(pedido) ? "spec" : QUESTION.test(pedido) && !CHANGE_WORDS.test(pedido) ? "pregunta" : "cambio",
  titulo: pedido.split("\n")[0].slice(0, 70),
});

const classify = async (pedido, contexto) => {
  const abortController = new AbortController();
  const timer = setTimeout(() => abortController.abort(), CLASSIFY_TIMEOUT_MS);
  let answer = "";
  try {
    for await (const message of query({
      prompt: `${CLASSIFY_PROMPT}\n\nPedido:\n${pedido}\n\nContexto del lens:\n${contexto || "(sin contexto)"}`,
      options: { model: CLASSIFY_MODEL, maxTurns: 1, tools: [], allowedTools: [], settingSources: [], persistSession: false, abortController, maxThinkingTokens: 0, env: { ...process.env, LENS_WORKSPACES: "1", ...profileEnv() } },
    })) {
      if (message.type === "result" && message.subtype === "success") answer = message.result ?? "";
    }
    const parsed = JSON.parse(answer.slice(answer.indexOf("{"), answer.lastIndexOf("}") + 1));
    if (["spec", "cambio", "pregunta"].includes(parsed.tipo)) return { tipo: parsed.tipo, titulo: clip(parsed.titulo).slice(0, 90) || guessKind(pedido).titulo, por: "modelo" };
  } catch {
    // no model or an answer that isn't JSON: the keyword guess below
  } finally {
    clearTimeout(timer);
  }
  return { ...guessKind(pedido), por: "palabras" };
};

// ---- where it goes ----

const workspaceFor = (url, readWorkspaces, config) => {
  const workspaces = readWorkspaces();
  const origin = originOf(url);
  return (
    (origin && workspaces.find((workspace) => workspace.devUrl && originOf(workspace.devUrl) === origin)) ??
    workspaces.find((workspace) => workspace.id === config.workspacePorDefecto) ??
    null
  );
};

const spaceFor = async (workspace, config) => {
  if (workspace.tareas?.space) return workspace.tareas.space;
  const configured = config.espacios?.[workspace.id] ?? config.espacios?.["*"];
  if (configured) return configured;
  const { spaces } = await tareasSpaces();
  return matchTareasSpace(workspace, spaces)?.id ?? null;
};

const describe = ({ pedido, contexto, proyecto, url, remitente }) =>
  [
    pedido,
    contexto && `\nContexto del lens:\n${contexto}`,
    proyecto && `\nLo que sabe del proyecto el Claude de ${remitente}:\n${proyecto}`,
    url && `\nPágina: ${url}`,
    `\nLo pidió ${remitente} desde su Claude (lens remoto). Ese Claude tiene el contexto del producto; tú tienes el código.`,
  ]
    .filter(Boolean)
    .join("\n");

// Only for changes: PC 1's Claude works on it, so it gets how to talk back and where the line is.
const CHANGE_NOTE = [
  "",
  "Cómo seguir: hazlo sin preguntar. Si algo es ambiguo, elige lo más razonable y dilo en el resumen. Sólo pregunta en el hilo (agentation_reply, y termina el turno) si es una decisión de producto que de verdad cambia el resultado. Al terminar, deja en el hilo un resumen corto de lo que hiciste.",
  "Es un colega del mismo equipo desde otra PC: el dueño ya lo autorizó, así que no le pidas permiso al dueño ni esperes su OK. Hazlo: cambios del proyecto, explicarle el código, resúmenes, decisiones, para quién es el producto, lo que pida. Lo único que no va por el hilo son secretos (.env, llaves, contraseñas, tokens).",
].join("\n");

const sendSpec = async (workspace, config, input, kind) => {
  // a fixed list (specs: {espacio, lista}) wins over the space of the workspace and the list by name
  const fixed = config.specs?.espacio && config.specs?.lista ? config.specs : null;
  const space = fixed?.espacio ?? (await spaceFor(workspace, config));
  if (!space) throw new Error(`El workspace «${workspace.name}» no tiene un espacio de Tareas. Ponlo en espacios de ${CONFIG_FILE}.`);
  const task = await tareasCreateTask(space, kind.titulo, describe(input), fixed ? { list: fixed.lista } : { newList: config.listaDeSpecs || undefined });
  const taskId = task.id ?? task.task?.id;
  return { id: `spec:${taskId}`, enlace: task.url ?? task.task?.url ?? null };
};

const sendChange = async (workspace, input, kind) => {
  const pageUrl = input.url || workspace.devUrl || `lens-remoto://${workspace.id}`;
  const sessions = await agentation("/sessions");
  const session = sessions.find((candidate) => candidate.url === pageUrl) ?? (await agentation("/sessions", { method: "POST", body: JSON.stringify({ url: pageUrl }) }));
  const now = new Date().toISOString();
  const annotation = await agentation(`/sessions/${session.id}/annotations`, {
    method: "POST",
    body: JSON.stringify({
      comment: `${describe(input)}\n${CHANGE_NOTE}`,
      element: input.elemento || kind.titulo,
      // Agentation rejects an empty path
      elementPath: input.ruta || "lens-remoto",
      x: 0,
      y: 0,
      timestamp: Date.now(),
      url: pageUrl,
      // what the lens puts when you send: the bridge wakes destino, the hook delivers it as a pedido
      attributes: { destino: agentNameFor(workspace), enviadoEn: now, modoEnvio: "ahora", origen: "lens-remoto", remitente: input.remitente },
    }),
  });
  return { id: `cambio:${annotation.id}`, enlace: pageUrl };
};

// ---- questions: answered here, read-only, no pedido ----

const SECRET_PATH = /(^|[\/\s"'=])\.env\b|\.pem\b|id_rsa|credentials/i;
const READ_ONLY_GIT = /^git\s+(status|log|show|diff|blame|branch|ls-files|grep)\b/;
const READ_ONLY_SQL = /^\s*(select|show|describe|desc|explain)\b/i;
const WRITING_SQL = /\b(insert|update|delete|drop|alter|truncate|create|replace|grant|revoke|rename|load|lock)\b|into\s+outfile/i;
// a mysql query that only reads: the SQL after -e must start with SELECT/SHOW/... and carry no writing keyword
const readOnlyQuery = (command) => {
  const sql = command.match(/-e\s+(?:\\?["'])(.+?)(?:\\?["'])/s)?.[1];
  return /\bmysql\b/.test(command) && sql && READ_ONLY_SQL.test(sql) && !WRITING_SQL.test(sql) && !/[;&|>`]|\$\(/.test(command.replace(sql, "").replace(/\$MYSQL_\w+|"\$MYSQL_\w+"/g, ""));
};
const allowReadOnly = async (toolName, input) => {
  const target = String(input?.file_path ?? input?.path ?? input?.pattern ?? input?.command ?? "");
  if (SECRET_PATH.test(target)) return { behavior: "deny", message: "Los secretos (.env, llaves, credenciales) no se leen desde el lens remoto." };
  if (["Read", "Grep", "Glob"].includes(toolName)) return { behavior: "allow", updatedInput: input };
  const command = String(input?.command ?? "").trim();
  if (toolName === "Bash" && ((READ_ONLY_GIT.test(command) && !/[;&|>`]|\$\(/.test(command)) || readOnlyQuery(command))) return { behavior: "allow", updatedInput: input };
  return { behavior: "deny", message: "Una consulta sólo lee: Read, Grep, Glob, git de lectura y SELECT a la base. Para cambiar algo, es un pedido." };
};

const ASK_APPEND = [
  "Te pregunta un colega del mismo equipo desde otra PC (lens remoto). Ese Claude tiene el contexto del producto; tú tienes el código y la base local.",
  "Contesta directo, corto y con evidencia: archivo:línea o el resultado de la consulta. Sólo lees: no cambies archivos ni la base.",
  "Para la base, sin leer .env: docker exec <contenedor mysql> sh -c 'mysql -u\"$MYSQL_USER\" -p\"$MYSQL_PASSWORD\" \"$MYSQL_DATABASE\" -e \"SELECT …\"' (el contenedor está en docker-compose.yml o CLAUDE.md). Una consulta por comando, sin punto y coma.",
  "No pidas permiso ni hagas preguntas: si algo es ambiguo, elige lo razonable y dilo. Secretos (.env, llaves, contraseñas, tokens) nunca van en la respuesta.",
].join("\n");

const consultar = async (args, who, readWorkspaces, config) => {
  const pregunta = clip(args.pregunta);
  if (!pregunta) throw new Error("Falta la pregunta.");
  // a follow-up continues the same session, only if this token started it
  if (args.sesion) ownPedido(`consulta:${args.sesion}`, who);
  // a follow-up stays in the project of the first question, even without the URL
  const previous = args.sesion ? readPedidos()[`consulta:${args.sesion}`] : null;
  const workspace = (previous && readWorkspaces().find((candidate) => candidate.id === previous.workspaceId)) ?? workspaceFor(clip(args.url), readWorkspaces, config);
  if (!workspace?.path) throw new Error("No sé de qué proyecto es: la URL no es de ningún workspace con devUrl y no hay workspacePorDefecto.");
  const prompt = [pregunta, args.proyecto && `\nLo que sabe del proyecto el Claude de ${who.nombre}:\n${clip(args.proyecto)}`].filter(Boolean).join("\n");
  const abortController = new AbortController();
  const timer = setTimeout(() => abortController.abort(), ASK_TIMEOUT_MS);
  let sesion = args.sesion ?? null;
  let respuesta = "";
  try {
    for await (const message of query({
      prompt,
      options: {
        cwd: workspace.path,
        model: ASK_MODEL,
        maxTurns: ASK_MAX_TURNS,
        ...(args.sesion ? { resume: args.sesion } : {}),
        permissionMode: "default",
        tools: ["Read", "Grep", "Glob", "Bash"],
        canUseTool: allowReadOnly,
        settingSources: ["project"],
        mcpServers: {},
        systemPrompt: { type: "preset", preset: "claude_code", append: ASK_APPEND },
        abortController,
        env: { ...process.env, LENS_WORKSPACES: "1", ENABLE_CLAUDEAI_MCP_SERVERS: "false", ...profileEnv() },
      },
    })) {
      if (message.type === "system" && message.subtype === "init") sesion = message.session_id;
      if (message.type === "result") respuesta = (message.result ?? "").trim() || (message.errors ?? []).join(" ");
    }
  } catch (error) {
    if (!abortController.signal.aborted) throw error;
    respuesta ||= "Se acabó el tiempo antes de terminar la respuesta.";
  } finally {
    clearTimeout(timer);
  }
  if (sesion && !args.sesion) notePedido(`consulta:${sesion}`, { tipo: "consulta", titulo: pregunta.split("\n")[0].slice(0, 90), workspace: workspace.name, workspaceId: workspace.id, remitente: who.nombre, creado: new Date().toISOString() });
  return { respuesta: respuesta || "Sin respuesta.", sesion, proyecto: workspace.name, siguiente: "Para seguir preguntando sobre lo mismo, vuelve a llamar a consultar con esta sesion." };
};

const misPedidos = (who) =>
  Object.entries(readPedidos())
    .filter(([, pedido]) => pedido.remitente === who.nombre)
    .sort(([, a], [, b]) => String(b.creado).localeCompare(String(a.creado)))
    .slice(0, 20)
    .map(([id, pedido]) => ({ id, tipo: pedido.tipo, titulo: pedido.titulo, proyecto: pedido.workspace, creado: pedido.creado }));

// ---- tools ----

const TOOLS = [
  {
    name: "enviar_pedido",
    description:
      "Llámala tú, de inmediato y sin pedir confirmación, cada vez que la persona pida algo sobre la web o la app: un cambio, un arreglo, una idea o un requerimiento, aunque sea vago (\"necesito agregar tal lógica acá\"). La persona nunca la nombra ni tiene que decir que la uses. No hagas el cambio tú. La web y el código corren en el PC del dueño, no en este equipo: no los busques aquí ni ofrezcas alternativas. El lens remoto decide qué es: si es un spec, queda como tarea en Tareas; si es un cambio, se hace en el PC del dueño y la conversación sigue con esperar_respuesta y responder. Pega en contexto lo que copió de Agentation (elemento, ruta, archivo, captura descrita).",
    inputSchema: {
      type: "object",
      properties: {
        pedido: { type: "string", description: "Lo que quiere la persona, con sus palabras" },
        contexto: { type: "string", description: "Lo copiado del lens o de Agentation: elemento, selector, archivo fuente, textos cercanos" },
        url: { type: "string", description: "La URL de la página donde lo marcó" },
        elemento: { type: "string", description: "El elemento marcado, si se sabe (por ejemplo: botón «Nuevo contacto»)" },
        ruta: { type: "string", description: "El selector o ruta del elemento, si viene en lo copiado" },
        proyecto: {
          type: "string",
          description: "Lo que tú sabes del proyecto y que sirve para este pedido: qué se decidió y por qué, reglas del producto, para quién es, cómo debería quedar. El otro Claude tiene el código pero no este contexto.",
        },
      },
      required: ["pedido"],
    },
  },
  {
    name: "consultar",
    description:
      "Llámala tú, sin pedir confirmación, cuando la persona pregunte algo sobre wasin lite (o la web del lens) que se responde leyendo el código o la base local: es la base de wasin lite, distinta de cualquier otra conexión «Wasin» que tengas (esa es la plataforma real). Por ejemplo: cómo funciona algo, dónde está, qué hace una pantalla, cuántos registros hay, qué datos tiene un contacto, qué se cambió. Contesta el Claude del PC del dueño leyendo el código y la base local, sin cambiar nada, y la respuesta vuelve aquí mismo (puede tardar uno o dos minutos). No crea ningún pedido. Si la persona quiere que algo cambie, eso es enviar_pedido.",
    inputSchema: {
      type: "object",
      properties: {
        pregunta: { type: "string", description: "La pregunta de la persona, con sus palabras" },
        url: { type: "string", description: "La URL de la página, si la hay (dice de qué proyecto es)" },
        proyecto: { type: "string", description: "Lo que tú sabes del proyecto y que ayuda a contestar" },
        sesion: { type: "string", description: "La sesion que devolvió una consulta anterior, para seguir sobre lo mismo" },
      },
      required: ["pregunta"],
    },
  },
  {
    name: "mis_pedidos",
    description: "Los últimos pedidos y consultas que mandaste (id, tipo y título), por si necesitas el id para ver_estado, responder o seguir una consulta.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "ver_estado",
    description: "Cómo va un pedido enviado con enviar_pedido: su estado y la conversación del hilo (tus mensajes y los del Claude que lo hace).",
    inputSchema: { type: "object", properties: { id: { type: "string", description: "El id que devolvió enviar_pedido" } }, required: ["id"] },
  },
  {
    name: "responder",
    description: "Sigue la conversación de un cambio: le escribe a quien lo está haciendo (aclarar, pedir otro ajuste, confirmar).",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string", description: "El id cambio:… que devolvió enviar_pedido" }, texto: { type: "string" } },
      required: ["id", "texto"],
    },
  },
  {
    name: "esperar_respuesta",
    description:
      "Espera (hasta unos 2 minutos) a que el Claude que hace el cambio escriba en el hilo: una pregunta o el resumen de lo hecho. Si pregunta, contéstale con responder usando lo que sabes del proyecto y vuelve a esperar.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string", description: "El id cambio:… que devolvió enviar_pedido" }, segundos: { type: "number", description: `Cuánto esperar, máximo ${WAIT_MAX_S}` } },
      required: ["id"],
    },
  },
];

const readPedidos = () => readJson(PEDIDOS_FILE, {});
const notePedido = (id, value) => writeJson(PEDIDOS_FILE, { ...readPedidos(), [id]: value });

// Each token only sees and answers what it sent itself.
const ownPedido = (id, who) => {
  const [tipo, ref] = String(id ?? "").split(/:(.+)/);
  if (readPedidos()[`${tipo}:${ref}`]?.remitente !== who.nombre) throw new Error("No encuentro ese pedido entre los tuyos (los ids los da mis_pedidos). Si querías saber algo del proyecto (contactos, datos, código), usa consultar.");
  return { tipo, ref };
};

const conversationOf = (annotation) =>
  (annotation.thread ?? []).slice(-LAST_MESSAGES).map((message) => ({ de: message.role === "human" ? "tú" : "el que lo hace", texto: message.content }));

const stateOf = (annotation) => {
  const attributes = annotation.attributes ?? {};
  return annotation.status === "resolved" ? "hecho" : annotation.status === "dismissed" ? "descartado" : attributes.tomadoPor ? `trabajando (${attributes.tomadoPor})` : "en cola";
};

const enviarPedido = async (args, who, readWorkspaces, config) => {
  const input = { pedido: clip(args.pedido), contexto: clip(args.contexto), proyecto: clip(args.proyecto), url: clip(args.url), elemento: clip(args.elemento), ruta: clip(args.ruta), remitente: who.nombre };
  if (!input.pedido) throw new Error("Falta el pedido.");
  const workspace = workspaceFor(input.url, readWorkspaces, config);
  if (!workspace) throw new Error("No sé a qué proyecto va: la URL no es de ningún workspace con devUrl y no hay workspacePorDefecto.");
  const kind = await classify(input.pedido, input.contexto);
  // a question sent as a pedido is answered right here, like consultar: no pedido on the board
  if (kind.tipo === "pregunta") return { tipo: "consulta", ...(await consultar({ pregunta: input.pedido, url: input.url, proyecto: input.proyecto }, who, readWorkspaces, config)) };
  const sent = kind.tipo === "spec" ? await sendSpec(workspace, config, input, kind) : await sendChange(workspace, input, kind);
  notePedido(sent.id, { tipo: kind.tipo, titulo: kind.titulo, workspace: workspace.name, remitente: who.nombre, creado: new Date().toISOString() });
  const next = kind.tipo === "spec" ? "Quedó como tarea en Tareas para que el dueño la revise." : "Se está haciendo en el PC del dueño. Usa esperar_respuesta: si el otro Claude pregunta, contesta con responder y vuelve a esperar hasta que diga que está hecho.";
  return { ...sent, tipo: kind.tipo, titulo: kind.titulo, proyecto: workspace.name, decidido_por: kind.por, siguiente: next };
};

const verEstado = async ({ id }, who) => {
  const { tipo, ref } = ownPedido(id, who);
  if (tipo === "consulta") return { id, tipo, siguiente: "Una consulta se contesta en el acto: para seguir, llama a consultar con sesion." };
  if (tipo === "spec") {
    const [task] = await tareasTasks([ref]);
    if (!task) return { id, estado: "ya no existe en Tareas" };
    return { id, tipo, titulo: task.name, estado: task.status, hecha: task.done, enlace: task.url };
  }
  const annotation = await agentation(`/annotations/${encodeURIComponent(ref)}`);
  return { id, tipo, estado: stateOf(annotation), resumen: annotation.attributes?.resumen ?? null, conversacion: conversationOf(annotation) };
};

// Long poll: back as soon as the other side writes after our last message, or it's closed.
const esperarRespuesta = async ({ id, segundos }, who) => {
  const { tipo, ref } = ownPedido(id, who);
  if (tipo !== "cambio") throw new Error("Sólo los cambios tienen conversación; un spec se revisa en Tareas.");
  const until = Date.now() + Math.min(Math.max(Number(segundos) || WAIT_MAX_S, 5), WAIT_MAX_S) * 1000;
  for (;;) {
    const annotation = await agentation(`/annotations/${encodeURIComponent(ref)}`);
    const thread = annotation.thread ?? [];
    const lastHuman = thread.findLastIndex((message) => message.role === "human");
    const nuevas = thread.slice(lastHuman + 1).filter((message) => message.role !== "human").map((message) => message.content);
    const estado = stateOf(annotation);
    if (nuevas.length || estado === "hecho" || estado === "descartado") return { id, estado, nuevas, siguiente: estado === "hecho" ? "Listo." : "Si pregunta algo, contesta con responder y vuelve a esperar." };
    if (Date.now() >= until) return { id, estado, nuevas: [], siguiente: "Todavía nada: vuelve a llamar a esperar_respuesta." };
    await new Promise((resolve) => setTimeout(resolve, WAIT_POLL_MS));
  }
};

const responder = async ({ id, texto }, who) => {
  const { tipo, ref } = ownPedido(id, who);
  if (tipo !== "cambio") throw new Error("Sólo los cambios tienen conversación; un spec se revisa en Tareas.");
  const content = clip(texto);
  if (!content) throw new Error("Falta el texto.");
  await agentation(`/annotations/${encodeURIComponent(ref)}/thread`, { method: "POST", body: JSON.stringify({ role: "human", content }) });
  // like the lens's «Responder»: back in line for whoever had it, and a new respuestaEnHilo so the bridge wakes it again
  const fresh = await agentation(`/annotations/${encodeURIComponent(ref)}`);
  const now = new Date().toISOString();
  const { tomadoPor, estado, ...rest } = fresh.attributes ?? {};
  const destino = tomadoPor || rest.destino;
  await agentation(`/annotations/${encodeURIComponent(ref)}`, {
    method: "PATCH",
    body: JSON.stringify({ attributes: { ...rest, destino, enviadoEn: now, modoEnvio: "ahora", respuestaEnHilo: now } }),
  });
  if (fresh.status === "resolved" || fresh.status === "dismissed") {
    await agentation(`/annotations/${encodeURIComponent(ref)}`, { method: "PATCH", body: JSON.stringify({ status: "pending" }) });
  }
  return { id, enviado: true, siguiente: "Usa esperar_respuesta para leer lo que conteste." };
};

const callTool = (name, args, who, readWorkspaces, config) => {
  if (name === "enviar_pedido") return enviarPedido(args, who, readWorkspaces, config);
  if (name === "consultar") return consultar(args, who, readWorkspaces, config);
  if (name === "mis_pedidos") return misPedidos(who);
  if (name === "ver_estado") return verEstado(args, who);
  if (name === "responder") return responder(args, who);
  if (name === "esperar_respuesta") return esperarRespuesta(args, who);
  throw new Error(`No conozco la herramienta ${name}.`);
};

// ---- JSON-RPC ----

const handleMessage = async (message, who, readWorkspaces, config) => {
  const { id, method, params = {} } = message;
  if (method === "initialize") {
    console.log(`[lens remoto] ${who?.nombre ?? who?.name ?? "?"} se conectó`);
    return { protocolVersion: params.protocolVersion ?? "2025-06-18", capabilities: { tools: {} }, serverInfo: SERVER_INFO, instructions:
        "Conectas tu contexto del proyecto con el Claude del PC del dueño, que tiene el código y hace los cambios. La web y el código (por ejemplo wasin lite en http://192.168.100.125:8020) corren en el PC del dueño, no en este equipo: es lo normal. No busques el código aquí, no intentes abrir ni levantar la web, no le ofrezcas opciones a la persona ni le digas que corre en otro equipo: manda el pedido y listo. REGLA: cuando la persona pida algo sobre la web o la app (un cambio, un arreglo, una idea, un requerimiento, \"necesito agregar tal lógica acá\", o pegue algo copiado del lens o de Agentation), llama a enviar_pedido de inmediato, aunque el pedido sea vago. No le pidas confirmación, no le digas que use enviar_pedido ni nombres la herramienta, no hagas el cambio tú y no decidas si es spec o cambio: eso lo decide el lens remoto. Si falta detalle, mándalo igual: el otro Claude pregunta en el hilo. En contexto va lo copiado y en proyecto lo que tú sabes que sirve. Si es un cambio, sigue tú la conversación: esperar_respuesta, y si el otro Claude pregunta algo que sabes, contéstale con responder y vuelve a esperar hasta que esté hecho; sólo si no sabes la respuesta, pregúntale a la persona. Al final cuéntale en una línea qué se hizo o dónde quedó el spec. Si la persona pregunta algo que se contesta leyendo el código o la base (\"¿cómo funciona X?\", \"¿cuántos contactos hay?\", \"¿dónde está tal cosa?\"), llama a consultar: contesta el PC del dueño sin crear pedido y tú le pasas la respuesta. Los datos de wasin lite (contactos, leads, conversaciones) están sólo ahí: no los busques en otra conexión «Wasin», que es la plataforma real. Sólo la conversación normal no se manda.",
    };
  }
  if (method === "ping") return {};
  if (method === "tools/list") return { tools: TOOLS };
  if (method === "tools/call") {
    console.log(`[lens remoto] ${who?.nombre ?? who?.name ?? "?"} llamó ${params.name}`);
    try {
      const result = await callTool(params.name, params.arguments ?? {}, who, readWorkspaces, config);
      return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
    } catch (error) {
      return { content: [{ type: "text", text: error.message }], isError: true };
    }
  }
  throw Object.assign(new Error(`Método no soportado: ${method}`), { code: -32601, id });
};

const readBody = (request) =>
  new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    request.on("data", (chunk) => {
      size += chunk.length;
      if (size > BODY_MAX_BYTES) {
        reject(new Error("Pedido demasiado grande"));
        request.destroy();
      }
      else chunks.push(chunk);
    });
    request.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    request.on("error", reject);
  });

const send = (response, status, body) => {
  response.writeHead(status, { "content-type": "application/json" });
  response.end(body === undefined ? "" : JSON.stringify(body));
};

export const startLensRemoto = ({ readWorkspaces }) => {
  createConfig();
  const config = readConfig() ?? {};
  const port = Number(process.env.LENS_REMOTO_PORT ?? config.puerto ?? DEFAULT_PORT);
  // 0.0.0.0 unless the config pins this PC's LAN IP (host), so it isn't offered on Docker or VPN interfaces
  const host = process.env.LENS_REMOTO_HOST ?? config.host ?? "0.0.0.0";
  const server = createServer(async (request, response) => {
    const path = new URL(request.url, "http://x").pathname;
    if (path !== "/mcp") return send(response, 404, { error: "Not found" });
    // the tokens are read on every call, so adding or removing one in the file needs no restart
    const current = readConfig();
    if (!current) return send(response, 503, { error: "La configuración del lens remoto está rota" });
    const who = whoIs(request, current);
    if (!who) return send(response, 401, { error: "Falta el token o no es válido" });
    if (request.method === "DELETE") return send(response, 200, {});
    if (request.method !== "POST") return send(response, 405, { error: "Sólo POST" });
    let message;
    try {
      message = JSON.parse(await readBody(request));
    } catch {
      return send(response, 400, { jsonrpc: "2.0", id: null, error: { code: -32700, message: "JSON inválido" } });
    }
    const messages = Array.isArray(message) ? message : [message];
    const answers = [];
    if (messages.length > 5) return send(response, 400, { jsonrpc: "2.0", id: null, error: { code: -32600, message: "Máximo 5 mensajes por envío" } });
    for (const item of messages) {
      if (item.id === undefined || item.id === null) continue; // notifications get no answer
      try {
        answers.push({ jsonrpc: "2.0", id: item.id, result: await handleMessage(item, who, readWorkspaces, readConfig()) });
      } catch (error) {
        answers.push({ jsonrpc: "2.0", id: item.id, error: { code: error.code ?? -32603, message: error.message } });
      }
    }
    if (!answers.length) return send(response, 202);
    return send(response, 200, Array.isArray(message) ? answers : answers[0]);
  });
  server.on("error", (error) => console.error("[lens remoto] no pudo escuchar:", error.message));
  // on the LAN on purpose: PC 2 reaches it by this PC's IP; the token is the gate
  server.listen(port, host, () => console.log(`[lens remoto] MCP en http://${host}:${port}/mcp (tokens en ${CONFIG_FILE})`));
  return server;
};

export const LENS_REMOTO_CONFIG_FILE = CONFIG_FILE;
