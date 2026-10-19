// /operator: a message that starts with it gives that session the lens-operator CLI (bin/lens-operator.mjs), so it can
// open other sessions, hand them tasks, wait for them and gather their answers. The command itself is stripped from
// what Claude reads; the instructions ride along on that turn and stay in the conversation for the next ones.
import { fileURLToPath } from "node:url";

const OPERATOR_PATTERN = /^\/operator\b[ \t]*/;
export const OPERATOR_CLI = fileURLToPath(new URL("./bin/lens-operator.mjs", import.meta.url));

export const isOperatorText = (text) => OPERATOR_PATTERN.test(String(text ?? ""));

export const operatorPrompt = (text) => {
  const request = String(text).replace(OPERATOR_PATTERN, "").trim();
  return [
    "<operator>",
    "En este hilo actúas como orquestador de Lens Workspaces. Tienes un CLI para manejar otras sesiones de Claude en los workspaces del usuario:",
    `  node ${OPERATOR_CLI} help`,
    "Comandos: workspaces, sessions <ws>, start <ws> \"<tarea>\" [--wait], send <ws> <sessionId> \"<msg>\" [--wait], wait <runId|sessionId> --workspace <ws>, read <ws> <sessionId> [--last N], runs, stop <runId>.",
    "Cómo trabajar:",
    "- Parte el pedido en tareas independientes y abre una sesión por tarea con start (sin --wait), así corren en paralelo; anota runId y sessionId.",
    "- Cada tarea tiene que ser autocontenida: qué hacer, en qué carpeta o archivos, qué entregar y cómo verificarlo. La otra sesión no ve este hilo.",
    "- Después espera cada una con wait (usa un timeout de Bash de 600000 ms; si devuelve done: false, vuelve a llamar wait) y lee lo que respondió.",
    "- Si una sesión espera un permiso, dile al usuario que lo responda en Workspaces; no lo apruebes tú.",
    "- No abras más de 4 sesiones a la vez y no abras sesiones para tareas triviales que puedes hacer tú.",
    "- Al final junta los resultados: qué hizo cada sesión, qué quedó pendiente y los links o archivos importantes.",
    "</operator>",
    "",
    request || "Quedas como orquestador en este hilo. Espera mi pedido.",
  ].join("\n");
};
