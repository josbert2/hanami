// Modelo «Automático»: elige el modelo por pedido, sin llamar a ningún modelo para decidirlo.
// - Haiku 4.5 para tareas de rutina («levanta el servidor», «baja cambios», «súbelo»);
// - Sonnet 5.5 para preguntas cortas;
// - Opus 5.5 para el resto (código, diseño, arreglos, varias tareas, imágenes).
// La caché de prompts es por modelo: en una sesión que ya trae mucho contexto, cambiar de modelo obliga a releerlo
// todo sin caché y sale más caro que seguir con el mismo. Por eso solo baja a uno más barato en sesiones nuevas o
// cortas; en una larga sigue con el que venía (subir a uno más capaz sí se hace siempre).
import { closeSync, existsSync, openSync, readSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export const AUTO_MODEL = "auto";
const ROUTINE_MODEL = "claude-haiku-4-5";
const QUESTION_MODEL = "claude-sonnet-5-5";
const DEFAULT_MODEL = "claude-opus-5-5";
// Haiku 4.5 doesn't take the effort parameter, and its context is 200K.
export const MODELS_WITHOUT_EFFORT = new Set([ROUTINE_MODEL]);
const SWITCH_MAX_CONTEXT_TOKENS = 30_000;
const CAPABILITY = { [ROUTINE_MODEL]: 1, [QUESTION_MODEL]: 2, [DEFAULT_MODEL]: 3, "claude-fable-5-1": 4 };
const SHORT_QUESTION_CHARS = 140;
const TAIL_BYTES = 256 * 1024;

const ROUTINE = /^(levanta\w*|arranca\w*|reinicia\w*|para (el|los) (servidor|contenedor)\w*|baja (los )?cambios|sube\w*|haz (el )?(pull|push|commit)|git \w+|abre\w*|cierra\w*|instala\w*( las)? dependencias|corre (las )?pruebas)\b/;
const HEAVY = /\b(mockup\w*|disen\w*|redisen\w*|variantes?|arregla\w*|corrig\w*|bug|falla\w*|implementa\w*|refactor\w*|migra\w*|investiga\w*|plan|fases)\b/;
const QUESTION_START = /^(que|como|donde|cual|cuales|cuanto|cuantos|cuando|por que|hay|tengo|esta|estoy|sabes|se puede)\b/;

const plain = (text) =>
  String(text ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[¿¡]/g, "")
    .trim();

export const pickModelFor = (rawText, imageCount = 0) => {
  const text = plain(rawText);
  const lines = text.split("\n").filter((line) => line.trim()).length;
  if (imageCount > 0 || lines > 2 || HEAVY.test(text)) return { model: DEFAULT_MODEL, reason: "trabajo de código, diseño o varias tareas" };
  if (ROUTINE.test(text)) return { model: ROUTINE_MODEL, reason: "tarea de rutina" };
  if (text.length <= SHORT_QUESTION_CHARS && (text.endsWith("?") || QUESTION_START.test(text))) return { model: QUESTION_MODEL, reason: "pregunta corta" };
  return { model: DEFAULT_MODEL, reason: "pedido general" };
};

// The model and context size of the session's last answer, read from the end of its transcript.
const lastTurnOf = (workspacePath, sessionId) => {
  if (!sessionId) return null;
  const file = join(homedir(), ".claude", "projects", workspacePath.replace(/[^a-zA-Z0-9]/g, "-"), `${sessionId}.jsonl`);
  if (!existsSync(file)) return null;
  const size = statSync(file).size;
  const length = Math.min(size, TAIL_BYTES);
  const buffer = Buffer.alloc(length);
  const descriptor = openSync(file, "r");
  try {
    readSync(descriptor, buffer, 0, length, size - length);
  } finally {
    closeSync(descriptor);
  }
  const lines = buffer.toString("utf8").split("\n").reverse();
  for (const line of lines) {
    if (!line.includes('"usage"')) continue;
    try {
      const entry = JSON.parse(line);
      const usage = entry.message?.usage;
      if (entry.type !== "assistant" || !usage) continue;
      const contextTokens = (usage.input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0) + (usage.cache_creation_input_tokens ?? 0);
      return { model: String(entry.message.model ?? "").replace(/-\d{8}$/, ""), contextTokens };
    } catch {}
  }
  return null;
};

export const routeModel = ({ text, imageCount, workspacePath, sessionId }) => {
  const choice = pickModelFor(text, imageCount);
  const lastTurn = lastTurnOf(workspacePath, sessionId);
  // Going down to a cheaper model on a long session costs more (no cache); going up for harder work is worth it.
  const isDowngrade = (CAPABILITY[lastTurn?.model] ?? 0) > (CAPABILITY[choice.model] ?? 0);
  if (lastTurn?.model && lastTurn.contextTokens > SWITCH_MAX_CONTEXT_TOKENS && isDowngrade) {
    return { model: lastTurn.model, reason: `sigue con ${lastTurn.model}: la sesión ya trae mucho contexto en caché` };
  }
  return choice;
};
