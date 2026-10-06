import type { MochiChoice, StatePalette, StateTemplate } from "./states-types";

export const STATE_KEYS = ["working", "subagent", "approval", "question", "done", "error", "unread", "idle"] as const;

export const STATE_INFO: Record<string, { label: string; hint: string; sample: string }> = {
  working: { label: "Trabajando", hint: "Corre un pedido", sample: "Leyendo styles.css" },
  subagent: { label: "Subagente", hint: "Un agente trabaja por Claude", sample: "Un subagente: leyendo app.js" },
  approval: { label: "Espera tu permiso", hint: "Bash, Edit o Write sin permiso", sample: "Espera tu permiso · Bash" },
  question: { label: "Pregunta", hint: "Tarjeta de pregunta abierta", sample: "Te hace una pregunta" },
  done: { label: "Listo", hint: "Terminó el pedido", sample: "Listo · 4 archivos" },
  error: { label: "Con error", hint: "El pedido falló", sample: "Con error" },
  unread: { label: "No leída", hint: "Terminó y no la abriste", sample: "Respuesta nueva" },
  idle: { label: "En calma", hint: "Nada corriendo", sample: "Detenido" },
};

// "accent" is the theme accent. Every color passes 3:1 on #1a1a1a.
export const STATE_PALETTES: StatePalette[] = [
  { id: "grafito", label: "Grafito", colors: { working: "accent", subagent: "#a5b4fc", approval: "#f5a524", question: "#22d3ee", done: "#34d399", error: "#ff8d97", unread: "#3ddcff", idle: "#6b6b6b" } },
  { id: "neon", label: "Neón", colors: { working: "#b4ff39", subagent: "#ff3cac", approval: "#fbbf24", question: "#00c6ff", done: "#39ffb6", error: "#ff6b6b", unread: "#00d4ff", idle: "#6b6b6b" } },
  { id: "pastel", label: "Pastel", colors: { working: "#dcf58f", subagent: "#c4b5fd", approval: "#ffd27a", question: "#bae6fd", done: "#a7f3d0", error: "#ffb3b6", unread: "#a5f3fc", idle: "#737373" } },
  { id: "mono", label: "Mono", hint: "por forma", colors: { working: "#ededed", subagent: "#d6d6d6", approval: "#d6d6d6", question: "#d6d6d6", done: "#a3a3a3", error: "#ededed", unread: "#ffffff", idle: "#6b6b6b" } },
  { id: "atardecer", label: "Atardecer", colors: { working: "#ff9f43", subagent: "#e8417f", approval: "#ffc371", question: "#ffd9a0", done: "#ffe29a", error: "#ff5f6d", unread: "#f472b6", idle: "#7a6e60" } },
];

const zenMochi: Record<string, MochiChoice> = { working: { anim: "thinking" }, subagent: { anim: "thinking" }, done: { anim: "idle" }, error: { anim: "ratelimit" } };

// Plantillas: a whole look in one go (palette, loaders, Mochi and «unificar»). Every color passes 3:1 on #1a1a1a.
export const STATE_TEMPLATES: StateTemplate[] = [
  { id: "grafito", label: "Grafito clásico", hint: "Lo de siempre: lima al trabajar y ámbar al pedir permiso.", palette: "grafito", loader: "px-spiral", loaderColor: "indigo" },
  { id: "terminal", label: "Terminal", hint: "Verde fósforo y un ecualizador, como una consola de antes.", colors: { working: "#39ff6a", subagent: "#8bd450", approval: "#e6db74", question: "#66d9ef", done: "#a6e22e", error: "#ff6e6e", unread: "#50fa7b", idle: "#6b7d6b" }, loader: "pro-bars", loaderColor: "state", loaders: { subagent: "px-rain" }, mochi: { working: { anim: "searching" } } },
  { id: "neon", label: "Neón noche", hint: "Colores encendidos y un cometa que no para.", palette: "neon", loader: "pro-comet", loaderColor: "state", loaders: { subagent: "pro-orbit" } },
  { id: "pastel", label: "Pastel suave", hint: "Tonos claros y puntos que respiran.", palette: "pastel", loader: "pro-breath", loaderColor: "state" },
  { id: "zen", label: "Zen", hint: "Todo calmo: ondas lentas y un Mochi que piensa sin apuro.", colors: { working: "#9ad1c4", subagent: "#b9b4e8", approval: "#e8c48f", question: "#a9cfe8", done: "#a8d5a2", error: "#e8a3a3", unread: "#c8e3f0", idle: "#7d7d7d" }, loader: "pro-breath", loaderColor: "state", loaders: { subagent: "pro-waves" }, mochi: zenMochi },
  { id: "arcade", label: "Arcade", hint: "Colores vivos, órbita y un Mochi que gira al terminar.", colors: { working: "#ffe14d", subagent: "#ff4dd2", approval: "#ff9f1c", question: "#4dd2ff", done: "#3dff8f", error: "#ff4d6a", unread: "#b48cff", idle: "#7a7a9a" }, loader: "pro-orbit", loaderColor: "state", loaders: { subagent: "pro-comet" }, mochi: { done: { anim: "dizzy" } } },
  { id: "atardecer", label: "Atardecer", hint: "Naranjas y rosas cálidos con un anillo orbital.", palette: "atardecer", loader: "pro-orbit", loaderColor: "state" },
  { id: "alto", label: "Alto contraste", hint: "Colores bien separados y fáciles de leer, pensada para accesibilidad.", colors: { working: "#ffe600", subagent: "#ff9eff", approval: "#ffb000", question: "#00e5ff", done: "#00ff85", error: "#ff5c5c", unread: "#8fb8ff", idle: "#a3a3a3" }, loader: "pro-bars", loaderColor: "state" },
];

// Mochi: each of our states rides on one of the engine's (its face, badge and one-shot moves) with its own color.
export const MOCHI_ANIMS: [id: string, label: string][] = [
  ["working", "Trabaja, con puntos"],
  ["thinking", "Piensa, mira arriba"],
  ["searching", "Busca de lado a lado"],
  ["approval", "Salta con «!»"],
  ["question", "Inclina la cabeza con «?»"],
  ["finished", "Da una vuelta"],
  ["error", "Se sacude"],
  ["ratelimit", "Suda, cansado"],
  ["sleeping", "Duerme"],
  ["idle", "Quieto"],
  ["dizzy", "Mareado"],
];
export const MOCHI_DEFAULT_ANIM: Record<string, string> = { working: "working", subagent: "working", approval: "approval", question: "question", done: "finished", error: "error", unread: "idle", idle: "sleeping" };
export const RUN_STATE_TO_MOCHI: Record<string, string> = { working: "working", approval: "approval", finished: "finished", error: "error", idle: "idle", rest: "sleeping" };

export const STATE_SWATCHES = ["#c6f432", "#a5b4fc", "#a78bfa", "#22d3ee", "#4da3ff", "#f472b6", "#34d399", "#ff9f43", "#f5a524", "#ff8d97", "#ededed"];
export const MOCHI_SWATCHES = ["#3b9eff", "#a78bfa", "#22d3ee", "#34d399", "#f5a524", "#f472b6"];
export const STATE_NODE: Record<string, string> = { working: "is-live", subagent: "is-live is-sub", approval: "is-approval", question: "is-approval is-question", done: "is-done", error: "is-error", unread: "is-new", idle: "" };
export const STATE_SAMPLE_TITLE: Record<string, string> = { working: "Personalización de colores", subagent: "Dónde está lo de Instagram", approval: "Scraper de referencias", question: "Revisar el onboarding", done: "Levantar Workspaces", error: "Configurar el puente", unread: "Soporte multiplataforma", idle: "Lo más pesado" };
export const STATE_SAMPLE_WHEN: Record<string, string> = { working: "ahora", subagent: "1 min", approval: "3 min", question: "5 min", done: "8 min", error: "1 h", unread: "12 min", idle: "2 h" };
export const STATE_GROUND = "#1a1a1a";
export const HEX_COLOR = /^#[0-9a-f]{6}$/i;
export const HEX_INPUT_LENGTH = 7;
export const FALLBACK_ACCENT = "#c6f432";
export const MIN_CONTRAST = 3;
export const LOADER_STATES = ["working", "subagent"];

export const STUDIO_TABS = [
  { id: "templates", label: "Plantillas" },
  { id: "palette", label: "Paleta" },
  { id: "states", label: "Por estado" },
  { id: "loaders", label: "Loaders" },
  { id: "mochi", label: "Mochi" },
] as const;
export const PALETTE_DOT_KEYS = ["working", "approval", "subagent", "done", "error", "unread"];
export const PALETTE_BAR_KEYS = ["working", "approval", "done", "error"];
export const MOCHI_PANEL_KEYS = ["working", "approval", "subagent", "question", "done", "error", "idle"];
export const STORY_FRAMES: [key: string, label: string, when: string, activity: string][] = [
  ["working", "1 · Trabajando", "0:00", "Leyendo app.js"],
  ["approval", "2 · Pide permiso", "0:42", "Espera tu permiso"],
  ["subagent", "3 · Subagente", "1:05", "Un subagente: leyendo"],
  ["done", "4 · Listo", "3:18", "Listo"],
  ["idle", "5 · En calma", "3:26", ""],
];

export const STATE_PALETTES_STORAGE_KEY = "lens-ws-state-palettes";
export const STATE_TEMPLATES_STORAGE_KEY = "lens-ws-state-templates";
export const MAX_SAVED_ENTRIES = 12;
export const MIN_PALETTE_SLOTS = 3;
export const MINE_PREFIX = "mine:";

export const STUDIO_DOT_MATRIX_SIZE_PX = 18;
export const STUDIO_DOT_MATRIX_DOT_SIZE_PX = 2.8;
export const ISLAND_MOCHI_PX = 30;
export const ISLAND_REST_MOCHI_PX = 26;
export const TEMPLATE_MOCHI_PX = 40;
export const ROW_MOCHI_PX = 22;
export const CHIP_MOCHI_PX = 26;
export const CARD_MOCHI_PX = 52;
export const PIN_RING_PX = 30;
export const PIN_RING_RADIUS = 12;

// Estados a pantalla completa: a simulated run that loops through every state with your draft.
export const DEMO_TASKS: [task: string, activity: string][] = [
  ["Leer la configuración", "Leyendo styles.css"],
  ["Detectar estados de la app", 'Buscando "data-state"'],
  ["Armar la paleta", "Editando app.js"],
  ["Probar el contraste", "Corriendo node contrast.mjs"],
  ["Dejar la vista previa", "Comprobando el cambio"],
];
export const DEMO_FRAMES: { key: string; step?: number; task?: string; activity: string }[] = [
  ...DEMO_TASKS.map(([task, activity], index) => ({ key: "working", step: index + 1, task, activity })),
  { key: "approval", activity: "Necesita tu permiso" },
  { key: "subagent", activity: "Delegando: explorador" },
  { key: "question", activity: "Te hizo una pregunta" },
  { key: "done", activity: "Listo · 4 archivos" },
  { key: "error", activity: "Se detuvo con un error" },
  { key: "unread", activity: "Listo en otra sesión" },
  { key: "idle", activity: "Escribe abajo y despierta" },
];
export const DEMO_SPEEDS: [id: string, label: string, factor: number][] = [
  ["slow", "Lenta", 1.7],
  ["normal", "Normal", 1],
  ["fast", "Rápida", 0.55],
];
export const DEMO_STEP_MS = 2600;
export const DEMO_TASK_STEP_FACTOR = 0.55;
export const DEMO_TASK_COUNT = 5;
export const DEMO_ERROR_STEP = 4;
export const DEMO_ISLAND_STATE: Record<string, string> = { working: "working", subagent: "working", approval: "approval", question: "approval", done: "finished", error: "error", unread: "finished", idle: "rest" };
export const DEMO_ISLAND_LABEL: Record<string, string> = { working: "trabajando", subagent: "trabajando", approval: "espera tu permiso", question: "te pregunta", done: "listo", error: "con error", unread: "listo" };
export const DEMO_PIN_STATUS: Record<string, string> = { approval: "waiting", question: "waiting", done: "done", unread: "done", error: "stopped" };
export const DEMO_RUNNING_KEYS = ["working", "subagent", "approval", "question"];
export const DEMO_ISLAND_MOCHI_PX = 38;
export const DEMO_REST_MOCHI_PX = 34;
export const DEMO_CARD_MOCHI_PX = 32;
export const DEMO_PIN_RING_PX = 34;
export const DEMO_PIN_RADIUS = 13;
export const DEMO_PIN_TOP_PX = 66;
