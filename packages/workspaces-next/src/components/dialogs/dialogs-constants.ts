export const INSPECT_DEBOUNCE_MS = 250;
export const SAVED_FLASH_MS = 1400;
export const LENS_PROBE_TIMEOUT_MS = 2500;
export const LENS_OPEN_DELAY_MS = 150;
export const GUARD_HAPPY_MS = 1200;
export const SUGGESTIONS_SHOWN = 6;
export const FOLDER_TAGS_SHOWN = 3;
export const MOCHI_PREVIEW_PX = 120;
export const MOCHI_PREVIEW_RESOLUTION_PX = 220;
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

export const WORKSPACE_PALETTE = ["#22d3ee", "#3b9eff", "#a78bfa", "#f472b6", "#ff8d97", "#f5a524", "#c6f432", "#34d399"];

export const PICKER_MENU_GAP_PX = 8;
export const PICKER_VIEWPORT_MARGIN_PX = 12;
export const PICKER_METER_STEPS = [1, 2, 3, 4, 5];
