// «Mejorar prompt» in the composer: Haiku rewrites the draft into a precise, technical request for the coding agent
// (same idea as Agentation's requirement assistant, lens/requirement-assistant.ts), cheap enough to use on every message.

const DRAFT_MAX_CHARS = 8_000;

const IMPROVE_PROMPT_RULES = [
  "Reescribes el borrador de un mensaje que una persona le va a mandar a un agente de código (Claude Code) que trabaja dentro de su proyecto.",
  "Devuelve el mismo pedido convertido en un prompt técnico, preciso y accionable. Conserva la intención original: no inventes cambios, archivos ni requisitos que la persona no pidió.",
  "",
  "Cómo debe quedar:",
  "- Primera línea: el objetivo en una frase, en imperativo (\"Arregla…\", \"Agrega…\", \"Cambia…\").",
  "- Luego, solo si aplica, líneas cortas con: dónde (vista, componente, archivo o ruta que el borrador nombre), qué cambia y cómo debe quedar, y \"No tocar:\" con lo que debe seguir igual.",
  "- Si es un bug: síntoma, cuándo pasa y qué se esperaba. Pide encontrar la causa antes de cambiar código.",
  "- Cierra con \"Listo cuando:\" y una o dos comprobaciones concretas (typecheck, probarlo en la app, una captura de la vista).",
  "- Lo que no se pueda deducir del borrador va al final en una línea \"Por confirmar:\"; no lo adivines.",
  "",
  "Evita lo que hace salir mal el trabajo:",
  "- Nada de pedidos vagos (\"mejóralo\", \"hazlo bonito\", \"arréglalo todo\"): baja cada uno a algo que se pueda comprobar.",
  "- No amplíes el alcance: un cambio de diseño no toca la lógica; un arreglo no refactoriza lo que no hace falta.",
  "- No pidas reescribir desde cero, agregar dependencias ni borrar cosas si el borrador no lo pide.",
  "- Si el borrador menciona una captura o imagen adjunta, mantén la referencia.",
  "",
  "Escribe en español neutro, sin voseo, frases cortas. Sin saludos, sin títulos markdown, sin explicar lo que hiciste ni envolverlo en comillas o bloques de código.",
  "Responde solo con el prompt reescrito.",
].join("\n");

export const buildImprovePrompt = ({ text, workspaceName }) =>
  [
    IMPROVE_PROMPT_RULES,
    workspaceName ? `Proyecto: ${workspaceName}` : "",
    `Borrador original:\n${text.length > DRAFT_MAX_CHARS ? `${text.slice(0, DRAFT_MAX_CHARS)}\n…` : text}`,
  ]
    .filter(Boolean)
    .join("\n\n");

// Haiku sometimes wraps the answer in a fence or quotes anyway: keep only the prompt.
export const cleanImprovedPrompt = (answer) =>
  answer
    .trim()
    .replace(/^```[a-z]*\n([\s\S]*?)\n```$/, "$1")
    .replace(/^"([\s\S]*)"$/, "$1")
    .trim();
