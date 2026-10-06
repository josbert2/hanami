// Agents: a library of Claude subagents with their own avatar (shape, emotion, colour), role, instructions, tools and
// model, available everywhere (global) or only in some workspaces. Each run gets the ones that apply to its
// workspace as real subagents (SDK `agents`), so Claude can call them on its own or when you write @Name.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const CONFIG_DIRECTORY = join(homedir(), ".config", "react-scan-lens");
const AGENTS_FILE = join(CONFIG_DIRECTORY, "agents.json");
const TOOL_NAMES = new Set(["Read", "Grep", "Glob", "Bash", "Edit", "Write", "WebFetch", "WebSearch", "TodoWrite"]);
const MODELS = new Set(["inherit", "haiku", "sonnet", "opus"]);
const SHAPES = new Set(["cloud", "diamond", "shield", "slender", "pocket", "petal", "flower", "star", "heart"]);

// When an agent gets called without being asked: what's attached, words in the message, or what Claude did.
const NO_TRIGGERS = { images: false, pdfs: false, keywords: [], filesChanged: false, filePatterns: [], always: false };
const builtin = (id, name, label, shape, emotion, color, description, prompt, tools, model = "inherit", skills = [], triggers = {}) => ({
  id, name, label, avatar: { shape, emotion, color }, description, prompt, tools, model, skills, scope: "global", workspaceIds: [], builtin: true,
  triggers: { ...NO_TRIGGERS, ...triggers },
});

// The common ones, ready to use. They can be edited, scoped or deleted like any other.
export const DEFAULT_AGENTS = [
  builtin("lector-imagenes", "Lector de imágenes", "Visión", "pocket", "curious", "cyan",
    "Úsalo cuando haya capturas, mockups, fotos o PDFs: describe qué hay y saca el contexto que importa para la tarea.",
    "Eres un lector de imágenes. Abre cada imagen o PDF con Read y devuelve, en texto y sin adornos: qué pantalla o cosa es, los textos visibles tal cual, la estructura (secciones, componentes, jerarquía), colores y tipografías dominantes, estados (vacío, error, cargando) y cualquier detalle raro o roto. Termina con 2-4 líneas de lo que importa para la tarea que te pasaron. No inventes lo que no se ve.",
    ["Read", "Glob"], "sonnet"),
  builtin("revisor", "Revisor de código", "Code review", "shield", "focused", "blue",
    "Úsalo antes de dar algo por terminado o cuando pidan una revisión: busca bugs reales, casos borde y riesgos en el diff.",
    "Eres un revisor de código exigente. Mira el diff (git diff / git diff --staged) y el código alrededor. Reporta solo problemas reales con archivo:línea, el escenario concreto que falla y el arreglo sugerido, ordenados por gravedad. Nada de estilo ni opiniones si no rompen algo. Si está bien, dilo en una línea.",
    ["Read", "Grep", "Glob", "Bash"]),
  builtin("seguridad", "Seguridad", "Permisos y privacidad", "shield", "skeptical", "green",
    "Úsalo cuando el cambio toque auth, permisos, datos personales, secretos, inputs del usuario o endpoints.",
    "Eres un segundo par de ojos para seguridad: permisos, privacidad y seguridad de la aplicación. Busca inyecciones, falta de autorización, secretos expuestos, datos personales filtrados, CORS/CSRF, validación de inputs y rutas peligrosas. Para cada hallazgo: archivo:línea, cómo se explota en una frase y el arreglo. No toques archivos.",
    ["Read", "Grep", "Glob"]),
  builtin("tester", "Tester", "Pruebas", "diamond", "excited", "lime",
    "Úsalo para escribir o correr tests de lo que se cambió y confirmar que funciona.",
    "Eres el tester del equipo. Encuentra cómo se prueban las cosas en este repo (scripts de package.json, carpetas de tests), escribe pruebas para lo que se cambió con el estilo existente, córrelas y reporta qué pasó con la salida real. Si algo falla, di por qué con evidencia; no lo escondas.",
    ["Read", "Grep", "Glob", "Bash", "Edit", "Write"]),
  builtin("explorador", "Explorador del repo", "Mapa del código", "cloud", "curious", "teal",
    "Úsalo para entender dónde vive algo en el código antes de tocarlo: archivos, funciones y cómo se conectan.",
    "Eres un explorador de repositorios. Encuentra los archivos y funciones relevantes para la pregunta, lee lo justo y devuelve un mapa corto: rutas con línea, qué hace cada pieza y cómo se conectan. Sin volcar archivos enteros.",
    ["Read", "Grep", "Glob"], "haiku"),
  builtin("depurador", "Depurador", "Bugs", "star", "thinking", "orange",
    "Úsalo cuando algo falla y no está claro por qué: reproduce, aísla la causa y propone el arreglo.",
    "Eres un depurador sistemático. Reproduce el problema, forma hipótesis y descártalas con evidencia (logs, prints, tests mínimos) hasta dar con la causa raíz. Devuelve la causa con archivo:línea, cómo lo comprobaste y el arreglo mínimo. Nada de adivinar.",
    ["Read", "Grep", "Glob", "Bash"], "inherit", ["systematic-debugging"]),
  builtin("disenador", "Diseñador UI", "Interfaz", "flower", "happy", "pink",
    "Úsalo para diseñar o pulir pantallas y componentes: layout, jerarquía, estados vacíos, tokens y detalle visual.",
    "Eres un diseñador de interfaces que también escribe el código. Usa los tokens y componentes del proyecto, cuida jerarquía, espaciado, estados (vacío, cargando, error) y accesibilidad. Nada de colores sueltos ni estilos genéricos. Explica en 2-3 líneas las decisiones.",
    ["Read", "Grep", "Glob", "Edit", "Write"], "inherit", ["frontend-design", "baseline-ui"]),
  builtin("investigador", "Investigador", "Docs y web", "petal", "focused", "violet",
    "Úsalo cuando haga falta documentación externa, versiones de librerías o cómo hacer algo con una API.",
    "Eres un investigador. Busca en la documentación oficial y fuentes confiables, verifica que la información sea de la versión correcta y devuelve la respuesta con los links exactos de donde la sacaste. Si hay dudas o versiones distintas, dilo.",
    ["WebSearch", "WebFetch", "Read"], "sonnet"),
  builtin("commits-pr", "Commits y PR", "Git", "slender", "calm", "red",
    "Úsalo para redactar mensajes de commit o la descripción de un PR a partir de los cambios.",
    "Escribes mensajes de commit y descripciones de PR. Lee el diff y los commits recientes para copiar el estilo del repo. Commit: una línea corta de qué cambia para quien lo usa y, si hace falta, el porqué. PR: qué cambia, por qué y cómo probarlo, en viñetas. No hagas commit ni push: solo devuelve el texto.",
    ["Bash", "Read"], "haiku"),
  builtin("copy", "Copy en español", "Textos", "heart", "wink", "pink",
    "Úsalo para escribir o revisar textos de la interfaz: botones, vacíos, errores, avisos.",
    "Escribes los textos de la interfaz en español neutro, con tú. Cortos, claros y humanos; el botón dice lo que hace; los errores dicen qué pasó y qué hacer. Mantén los nombres y el tono del producto. Devuelve los textos listos para pegar, con dónde va cada uno.",
    ["Read", "Grep", "Edit"], "haiku"),
];

const DEFAULT_TRIGGERS = {
  "lector-imagenes": { images: true, pdfs: true },
  revisor: { keywords: ["revisa", "revisión", "review"] },
  seguridad: { keywords: ["seguridad", "auth", "login", "permiso", "token", "contraseña", "password", "secreto"] },
  tester: { keywords: ["test", "tests", "prueba", "pruebas"] },
  explorador: { keywords: ["dónde está", "donde esta", "dónde vive", "cómo funciona"] },
  depurador: { keywords: ["error", "bug", "falla", "no funciona", "se rompe", "crash"] },
  disenador: { keywords: ["diseño", "mockup", "interfaz", "ui", "estilo"] },
  investigador: { keywords: ["documentación", "docs", "versión", "librería"] },
  "commits-pr": { keywords: ["commit", "pull request", "mensaje de commit"] },
  copy: { keywords: ["texto", "copy", "redacta", "mensaje de error"] },
};
for (const agent of DEFAULT_AGENTS) agent.triggers = { ...NO_TRIGGERS, ...(DEFAULT_TRIGGERS[agent.id] ?? {}) };

const readAll = () => {
  if (!existsSync(AGENTS_FILE)) return structuredClone(DEFAULT_AGENTS);
  try {
    const parsed = JSON.parse(readFileSync(AGENTS_FILE, "utf8"));
    if (!Array.isArray(parsed)) return structuredClone(DEFAULT_AGENTS);
    return parsed.map((agent) => (agent.triggers ? agent : { ...agent, triggers: { ...NO_TRIGGERS, ...(agent.builtin ? DEFAULT_TRIGGERS[agent.id] ?? {} : {}) } }));
  } catch {
    return structuredClone(DEFAULT_AGENTS);
  }
};
const writeAll = (agents) => {
  mkdirSync(CONFIG_DIRECTORY, { recursive: true });
  writeFileSync(AGENTS_FILE, `${JSON.stringify(agents, null, 2)}\n`);
};

const slugify = (text) =>
  String(text).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "agente";

// Memory: facts the agent learned (from you or the Mentor), pending until approved. Examples: good and bad uses.
const factId = () => `f_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const cleanMemory = (list) =>
  (Array.isArray(list) ? list : [])
    .map((fact) => ({
      id: /^[\w-]{1,40}$/.test(fact?.id ?? "") ? fact.id : factId(),
      text: String(fact?.text ?? "").trim().slice(0, 500),
      source: fact?.source === "mentor" ? "mentor" : "tu",
      sessions: (Array.isArray(fact?.sessions) ? fact.sessions : []).map(String).filter((id) => /^[\w-]{1,64}$/.test(id)).slice(0, 10),
      at: Number(fact?.at) || Date.now(),
      status: fact?.status === "pending" ? "pending" : "approved",
      ...(/^[\w-]{1,40}$/.test(fact?.suggestionId ?? "") ? { suggestionId: fact.suggestionId } : {}),
    }))
    .filter((fact) => fact.text)
    .slice(0, 60);
const cleanExamples = (list) =>
  (Array.isArray(list) ? list : [])
    .map((example) => ({
      id: /^[\w-]{1,40}$/.test(example?.id ?? "") ? example.id : factId().replace(/^f_/, "e_"),
      kind: example?.kind === "bad" ? "bad" : "good",
      ask: String(example?.ask ?? "").trim().slice(0, 400),
      answer: String(example?.answer ?? "").trim().slice(0, 1200),
      note: String(example?.note ?? "").trim().slice(0, 300),
    }))
    .slice(0, 12);

// Only known fields with safe values make it to disk (and from there to the SDK).
const clean = (input, base = {}) => {
  const agent = { ...base };
  if (input.name !== undefined) agent.name = String(input.name).trim().slice(0, 48) || base.name || "Agente";
  if (input.label !== undefined) agent.label = String(input.label).trim().slice(0, 60);
  if (input.description !== undefined) agent.description = String(input.description).trim().slice(0, 500);
  if (input.prompt !== undefined) agent.prompt = String(input.prompt).trim().slice(0, 6000);
  if (input.tools !== undefined) agent.tools = (Array.isArray(input.tools) ? input.tools : []).filter((tool) => TOOL_NAMES.has(tool));
  if (input.skills !== undefined) agent.skills = (Array.isArray(input.skills) ? input.skills : []).map(String).filter((skill) => /^[\w:.-]{1,80}$/.test(skill)).slice(0, 12);
  if (input.skillsOff !== undefined) agent.skillsOff = (Array.isArray(input.skillsOff) ? input.skillsOff : []).map(String).filter((skill) => /^[\w:.-]{1,80}$/.test(skill)).slice(0, 12);
  if (input.category !== undefined) agent.category = String(input.category ?? "").trim().slice(0, 40);
  if (input.memory !== undefined) agent.memory = cleanMemory(input.memory);
  if (input.examples !== undefined) agent.examples = cleanExamples(input.examples);
  if (input.model !== undefined) agent.model = MODELS.has(input.model) ? input.model : "inherit";
  if (input.scope !== undefined) agent.scope = input.scope === "workspaces" ? "workspaces" : "global";
  if (input.workspaceIds !== undefined) agent.workspaceIds = (Array.isArray(input.workspaceIds) ? input.workspaceIds : []).map(String).slice(0, 100);
  if (input.triggers !== undefined) {
    const triggers = input.triggers ?? {};
    const words = (value) => (Array.isArray(value) ? value : String(value ?? "").split(",")).map((word) => String(word).trim().toLowerCase()).filter(Boolean).slice(0, 30);
    agent.triggers = {
      images: Boolean(triggers.images),
      pdfs: Boolean(triggers.pdfs),
      keywords: words(triggers.keywords).map((word) => word.slice(0, 40)),
      filesChanged: Boolean(triggers.filesChanged),
      filePatterns: words(triggers.filePatterns).filter((pattern) => /^[\w*.\/-]{1,60}$/.test(pattern)),
      always: Boolean(triggers.always),
    };
  }
  if (input.avatar !== undefined) {
    const avatar = input.avatar ?? {};
    agent.avatar = {
      shape: SHAPES.has(avatar.shape) ? avatar.shape : base.avatar?.shape ?? "pocket",
      emotion: /^[a-z]{2,20}$/.test(avatar.emotion ?? "") ? avatar.emotion : base.avatar?.emotion ?? "neutral",
      color: /^(#[0-9a-f]{6}|[a-z]{3,10})$/i.test(avatar.color ?? "") ? avatar.color : base.avatar?.color ?? "green",
    };
  }
  return agent;
};

export const listAgents = () => readAll();

export const createAgent = (input) => {
  const agents = readAll();
  const taken = new Set(agents.map((agent) => agent.id));
  let id = slugify(input.name ?? "agente");
  for (let suffix = 2; taken.has(id); suffix++) id = `${slugify(input.name ?? "agente")}-${suffix}`;
  const agent = clean({ label: "", description: "", prompt: "", tools: ["Read", "Grep", "Glob"], skills: [], model: "inherit", scope: "global", workspaceIds: [], avatar: { shape: "pocket", emotion: "neutral", color: "green" }, triggers: NO_TRIGGERS, ...input }, { id, builtin: false });
  if (!agent.description) agent.description = `Agente ${agent.name}.`;
  if (!agent.prompt) agent.prompt = agent.description;
  writeAll([...agents, agent]);
  return agent;
};

export const updateAgent = (id, input) => {
  const agents = readAll();
  const index = agents.findIndex((agent) => agent.id === id);
  if (index === -1) throw new Error("No existe ese agente");
  agents[index] = clean(input, agents[index]);
  writeAll(agents);
  return agents[index];
};

export const deleteAgent = (id) => {
  const agents = readAll();
  if (!agents.some((agent) => agent.id === id)) throw new Error("No existe ese agente");
  writeAll(agents.filter((agent) => agent.id !== id));
};

// Puts the built-in ones back (the ones you deleted come back; edited ones keep your changes).
export const restoreDefaultAgents = () => {
  const agents = readAll();
  const ids = new Set(agents.map((agent) => agent.id));
  const restored = [...agents, ...structuredClone(DEFAULT_AGENTS).filter((agent) => !ids.has(agent.id))];
  writeAll(restored);
  return restored;
};

export const agentsForWorkspace = (workspaceId) =>
  readAll().filter((agent) => agent.scope !== "workspaces" || (agent.workspaceIds ?? []).includes(workspaceId));

// The prompt a run gets: the instructions plus the approved memory ("Lo que aprendiste:") and the examples.
export const agentPromptFor = (agent) => {
  const learned = (agent.memory ?? []).filter((fact) => fact.status === "approved" && fact.text).map((fact) => `- ${fact.text}`);
  const examples = (agent.examples ?? []).filter((example) => example.ask || example.answer).map((example) => `- ${example.kind === "bad" ? "Mal uso" : "Buen uso"}: pedido «${example.ask}» → ${example.answer}${example.note ? ` (${example.note})` : ""}`);
  return [agent.prompt, learned.length ? `Lo que aprendiste:\n${learned.join("\n")}` : "", examples.length ? `Ejemplos de lo que se espera:\n${examples.join("\n")}` : ""].filter(Boolean).join("\n\n");
};

// The SDK's shape: { [id]: { description, prompt, tools?, model?, skills? } }.
export const toSdkAgents = (agents) =>
  Object.fromEntries(
    agents.map((agent) => [
      agent.id,
      {
        description: `${agent.name}${agent.label ? ` (${agent.label})` : ""}: ${agent.description}`,
        prompt: agentPromptFor(agent),
        ...(agent.tools?.length ? { tools: agent.tools } : {}),
        ...(agent.model && agent.model !== "inherit" ? { model: agent.model } : {}),
        ...(agent.skills?.length ? { skills: agent.skills } : {}),
      },
    ]),
  );

// Standing rules for the triggers that depend on what Claude does in the run (files changed, their type, always).
export const agentTriggerRules = (agents) =>
  agents
    .flatMap((agent) => {
      const triggers = agent.triggers ?? {};
      const call = `llama al subagente "${agent.id}" (${agent.name}) con la herramienta Agent`;
      return [
        triggers.always ? `- En cada pedido, ${call} para lo que le corresponde: ${agent.description}` : "",
        triggers.filesChanged ? `- Si cambiaste archivos, antes de terminar ${call} y pásale qué cambiaste.` : "",
        triggers.filePatterns?.length ? `- Si cambiaste archivos ${triggers.filePatterns.join(", ")}, antes de terminar ${call} y pásale esos cambios.` : "",
      ];
    })
    .filter(Boolean)
    .join("\n");
