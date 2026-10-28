import { AUTO_MODE, AUTO_MODEL, FAST_EFFORT, FAST_MODE, FAST_MODEL } from "../composer-constants";
import type { ComposerSettings } from "../composer-types";

export interface AutoModeChoice {
  mode: "fast" | "normal" | "full" | "director";
  reason: string;
}

const SHORT_TEXT_CHARS = 140;
const LONG_TEXT_CHARS = 500;
const MANY_ITEMS = 3;
// "arregla" alone says nothing about what; a few words more already name the thing to fix.
const MIN_FIX_CHARS = 15;

const FIX_WORDS = /\b(arregla\w*|corrig\w*|corrije|bug|falla\w*|fallo|no funciona|no anda|no carga|no se ve|no puedo|no me deja|no sale|no aparece|no responde|se rompe|se cae|se traba|se queda pegad\w*|roto|rota|crash\w*|explota)\b/;
const HEAVY_WORDS = /\b(mockup\w*|disen\w*|redisen\w*|variantes?|investiga\w*|documentacion|busca en (la )?web|revisa el (codigo|diff)|code review|auditori\w*|refactor\w*|migra\w*|fases|plan completo|todas? las tareas)\b/;
const QUICK_COMMANDS = /^(baja (los )?cambios|sube\w*|levanta\w*|reinicia\w*|haz (el )?(pull|push|commit)|git \w+|abre\w*|cierra\w*)\b/;
const QUESTION_START = /^(que|como|donde|cual|cuales|cuanto|cuantos|cuando|por que|hay|tengo|esta|estoy|sabes|puedes|se puede|y si)\b/;

const plain = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[¿¡]/g, "")
    .trim();

// Rápido for questions and one-line chores, Director for something broken, Full for big or visual work
// (images, mockups, long or multi-task requests), Normal for the rest: one request, done directly.
export const pickAutoMode = (rawText: string, imageCount: number): AutoModeChoice => {
  const text = plain(rawText);
  const listItems = text.split("\n").filter((line) => /^\s*([-*]|\d+[.)])\s+/.test(line)).length;
  if (imageCount > 0) return { mode: "full", reason: "trae imágenes para el lector" };
  if (HEAVY_WORDS.test(text)) return { mode: "full", reason: "pide diseño, investigación o un trabajo grande" };
  if (listItems >= MANY_ITEMS || text.length > LONG_TEXT_CHARS) return { mode: "full", reason: "son varias tareas" };
  if (FIX_WORDS.test(text) && text.length >= MIN_FIX_CHARS) return { mode: "director", reason: "hay algo roto que arreglar" };
  if (QUICK_COMMANDS.test(text)) return { mode: "fast", reason: "es una tarea corta" };
  if (text.length <= SHORT_TEXT_CHARS && (text.endsWith("?") || QUESTION_START.test(text))) return { mode: "fast", reason: "es una pregunta" };
  return { mode: "normal", reason: "un pedido directo" };
};

export const resolveRunSettings = (settings: ComposerSettings, rawText: string, imageCount: number): ComposerSettings => {
  if (settings.mode !== AUTO_MODE) return settings;
  const { mode } = pickAutoMode(rawText, imageCount);
  return mode === FAST_MODE ? { ...settings, mode, autoMode: true, model: settings.model === AUTO_MODEL ? AUTO_MODEL : FAST_MODEL, effort: FAST_EFFORT } : { ...settings, mode, autoMode: true };
};
