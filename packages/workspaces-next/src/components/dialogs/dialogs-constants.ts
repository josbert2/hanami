export const INSPECT_DEBOUNCE_MS = 250;
export const SAVED_FLASH_MS = 1400;
export const LENS_PROBE_TIMEOUT_MS = 2500;
export const LENS_OPEN_DELAY_MS = 150;
export const GUARD_HAPPY_MS = 1200;
export const SUGGESTIONS_SHOWN = 6;
export const FOLDER_TAGS_SHOWN = 3;
export const MOCHI_PREVIEW_PX = 120;
export const MOCHI_PREVIEW_RESOLUTION_PX = 220;
export const MOCHI_OUTFIT_THUMB_PX = 44;
export const MOCHI_GUARD_PX = 52;
export const MOCHI_GUARD_RESOLUTION_PX = 96;
export const PASSWORD_MASK = "••••••••";

export const RULE_PRESETS = [
  { label: "Español neutro", rule: "Responde en español neutro, con tú." },
  { label: "Respuestas cortas", rule: "Respuestas cortas y directas, sin secciones ni títulos." },
  { label: "Sin commits solos", rule: "No hagas commit ni push sin que te lo pida." },
  { label: "Nada de producción", rule: "Nunca toques la base de datos ni los servidores de producción." },
  { label: "Sin builds", rule: "No corras builds de producción; para probar, levanta el servidor de desarrollo." },
  { label: "Cambio mínimo", rule: "Haz solo el cambio pedido; no reescribas, muevas ni renombres lo demás." },
  { label: "Tokens semánticos", rule: "Usa los tokens de color del proyecto (bg-primary, bg-danger…), nunca colores de Tailwind sueltos." },
  { label: "Pregunta antes de borrar", rule: "Pregunta antes de borrar archivos o carpetas." },
  { label: "Prueba antes de cerrar", rule: "Antes de decir que terminaste, prueba el cambio y dime cómo lo verificaste." },
  { label: "Sigue el estilo", rule: "Escribe el código como el que ya hay alrededor: mismos nombres, comentarios e idioms." },
];

export const OPTION_SHORT: Record<string, string> = { "claude-opus-5-5": "El más capaz", "claude-sonnet-5-5": "Equilibrado", "claude-haiku-4-5": "El más rápido" };

export const EFFORT_LABELS: Record<string, string> = { low: "Bajo", medium: "Medio", high: "Alto", xhigh: "Muy alto", max: "Máximo" };

export const MOCHI_COLORS = [
  { value: "classic", label: "Clásico", swatch: "linear-gradient(135deg, #ededef, #c4c5ca)" },
  { value: "workspace", label: "Del color del workspace", swatch: "workspace" },
  { value: "#bfe3ff", label: "Celeste", swatch: "#bfe3ff" },
  { value: "#d9c8ff", label: "Lavanda", swatch: "#d9c8ff" },
  { value: "#ffc9de", label: "Rosa", swatch: "#ffc9de" },
  { value: "#ffe2b0", label: "Durazno", swatch: "#ffe2b0" },
  { value: "#c9f2d9", label: "Menta", swatch: "#c9f2d9" },
];

export const MOCHI_MOODS = [
  { value: "", label: "Normal" },
  { value: "happy", label: "Feliz" },
  { value: "love", label: "Enamorado" },
  { value: "wink", label: "Guiñador" },
  { value: "annoyed", label: "Gruñón" },
];

export const WORKSPACE_PALETTE = ["#22d3ee", "#3b9eff", "#a78bfa", "#f472b6", "#ff8d97", "#DEDAF4", "#c6f432", "#34d399"];

export const PICKER_MENU_GAP_PX = 8;
export const PICKER_VIEWPORT_MARGIN_PX = 12;
export const PICKER_METER_STEPS = [1, 2, 3, 4, 5];

export const MEMORY_LOADING_PIXELS = 9;
export const MEMORY_BOX_EXTRA_PX = 2;

export const AGENT_EMOTIONS = [
  { value: "", label: "Normal" },
  { value: "happy", label: "Feliz" },
  { value: "love", label: "Enamorado" },
  { value: "surprised", label: "Sorprendido" },
  { value: "proud", label: "Orgulloso" },
  { value: "wink", label: "Guiño" },
  { value: "yawn", label: "Con sueño" },
  { value: "annoyed", label: "Gruñón" },
];
export const AGENT_STATES = [
  { value: "sleeping", label: "Durmiendo" },
  { value: "idle", label: "Normal" },
  { value: "thinking", label: "Pensando" },
  { value: "working", label: "Trabajando" },
  { value: "searching", label: "Buscando" },
  { value: "question", label: "Pregunta" },
  { value: "approval", label: "Pide permiso" },
  { value: "finished", label: "Terminó" },
  { value: "error", label: "Error" },
];
export const AGENT_LANGUAGES = [
  { value: "auto", label: "Automático" },
  { value: "es", label: "Español" },
  { value: "en", label: "English" },
  { value: "pt", label: "Português" },
  { value: "fr", label: "Français" },
  { value: "de", label: "Deutsch" },
  { value: "it", label: "Italiano" },
];
export const AGENT_GEMS = [
  { value: "classic", label: "Clásico", light: [237, 237, 239], deep: [196, 197, 202] },
  { value: "#3b82f6", label: "Azul", light: [67, 126, 247], deep: [0, 77, 233] },
  { value: "#14b8a6", label: "Turquesa", light: [39, 181, 162], deep: [0, 149, 124] },
  { value: "#8b5cf6", label: "Violeta", light: [133, 84, 246], deep: [62, 0, 205] },
  { value: "#ec4899", label: "Rosa", light: [227, 71, 152], deep: [211, 0, 109] },
  { value: "#ef4444", label: "Rojo", light: [231, 66, 65], deep: [207, 1, 0] },
  { value: "#f97316", label: "Naranja", light: [244, 115, 39], deep: [216, 63, 0] },
  { value: "#06b6d4", label: "Cian", light: [27, 180, 206], deep: [0, 147, 173] },
  { value: "#84cc16", label: "Lima", light: [136, 200, 28], deep: [106, 164, 0] },
  { value: "#22c55e", label: "Verde", light: [54, 193, 92], deep: [0, 159, 19] },
];
export const AGENT_ARC_SLOTS = [
  { x: 0, y: 34 },
  { x: 70, y: 22 },
  { x: 132, y: -12.7 },
  { x: 179, y: -66 },
  { x: 205, y: -132 },
];
export const AGENT_VOICE_RATES = [0.75, 1, 1.25, 1.5];
export const AGENT_VOICES_SHOWN = 12;
export const AGENT_VOICE_NAME_CHARS = 28;
export const AGENT_CUSTOM_COLOR_FALLBACK = "#c6f432";
export const AGENT_RING_FILL_FALLBACK = "#e9e9ec";
export const AGENT_RING_MOCHI_PX = 34;
export const AGENT_ARC_MOCHI_PX = 56;
export const AGENT_LIVE_RESOLUTION_PX = 324;
export const AGENT_NAME_MAX_CHARS = 48;
export const AGENT_LABEL_MAX_CHARS = 60;
export const AGENT_DESCRIPTION_MAX_CHARS = 500;
export const FULL_TURN_DEG = 360;

export const PROFILE_SWATCH_COLORS = ["#a78bfa", "#38bdf8", "#3dd68c", "#DEDAF4", "#ff6b6b", "#f472b6", "#c6f432"];
export const NEW_PROFILE_COLORS = ["#38bdf8", "#3dd68c", "#DEDAF4", "#ff6b6b", "#f472b6", "#a78bfa"];
export const PROFILE_NAME_MAX_LENGTH = 40;
