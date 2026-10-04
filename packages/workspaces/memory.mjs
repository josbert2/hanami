// Memory that learns: after a session, Claude reads it and proposes a few durable rules about the project or how
// the user works, skipping what CLAUDE.md already says. Only the ones the user ticks are written, under their own
// heading in the project's CLAUDE.md.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { getSessionMessages, query } from "@anthropic-ai/claude-agent-sdk";

const SUGGEST_MODEL = "haiku";
const TRANSCRIPT_MAX_CHARS = 24_000;
const MEMORY_HEADING = "## Aprendido en Workspaces";
const SUGGESTIONS_MAX = 5;

const claudeMdPath = (workspacePath) => join(workspacePath, "CLAUDE.md");
const readClaudeMd = (workspacePath) => (existsSync(claudeMdPath(workspacePath)) ? readFileSync(claudeMdPath(workspacePath), "utf8") : "");

const textOf = (message) => {
  const content = message.message?.content;
  if (typeof content === "string") return content;
  return (content ?? []).filter((block) => block.type === "text").map((block) => block.text).join("\n");
};

const transcriptOf = async (workspacePath, sessionId) => {
  const messages = await getSessionMessages(sessionId, { dir: workspacePath, limit: 400 });
  const lines = messages
    .filter((message) => ["user", "assistant"].includes(message.type) && !message.parent_tool_use_id)
    .map((message) => ({ role: message.type === "user" ? "Usuario" : "Claude", text: textOf(message).trim() }))
    .filter((line) => line.text && !line.text.startsWith("<"))
    .map((line) => `${line.role}: ${line.text}`);
  const transcript = lines.join("\n\n");
  return transcript.length > TRANSCRIPT_MAX_CHARS ? `…${transcript.slice(-TRANSCRIPT_MAX_CHARS)}` : transcript;
};

export const suggestMemory = async (workspacePath, sessionId) => {
  const transcript = await transcriptOf(workspacePath, sessionId);
  if (!transcript) return { items: [] };
  const prompt = [
    `Lee esta sesión de trabajo y propón hasta ${SUGGESTIONS_MAX} reglas o hechos DURABLES para guardar en el CLAUDE.md del proyecto,`,
    "para que la próxima sesión no repita errores ni preguntas: preferencias del usuario, convenciones del proyecto, comandos que funcionan, cosas que NO hacer.",
    "Solo lo que sirva en sesiones futuras; nada específico de esta tarea ni que ya esté en el CLAUDE.md actual. Español neutro, una línea cada una, en imperativo.",
    'Responde SOLO con JSON: {"items": [{"text": "la regla", "why": "en qué momento de la sesión salió"}]}. Si no hay nada que valga la pena, {"items": []}.',
    `\nCLAUDE.md actual:\n${readClaudeMd(workspacePath) || "(no existe)"}`,
    `\nSesión:\n${transcript}`,
  ].join("\n");
  let text = "";
  for await (const message of query({
    prompt,
    options: { cwd: workspacePath, model: SUGGEST_MODEL, maxTurns: 1, allowedTools: [], settingSources: [], permissionMode: "default", maxThinkingTokens: 0 },
  })) {
    if (message.type === "result" && message.subtype === "success") text = message.result ?? "";
  }
  try {
    const parsed = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
    return {
      items: (parsed.items ?? [])
        .filter((item) => typeof item?.text === "string" && item.text.trim())
        .slice(0, SUGGESTIONS_MAX)
        .map((item) => ({ text: item.text.trim(), why: String(item.why ?? "").trim() })),
    };
  } catch {
    return { items: [] };
  }
};

export const applyMemory = (workspacePath, lines) => {
  const cleanLines = lines.map((line) => String(line).replace(/\s+/g, " ").trim()).filter(Boolean);
  if (!cleanLines.length) throw new Error("No elegiste ninguna");
  const current = readClaudeMd(workspacePath);
  const bullets = cleanLines.map((line) => `- ${line}`).join("\n");
  const next = current.includes(MEMORY_HEADING)
    ? current.replace(MEMORY_HEADING, `${MEMORY_HEADING}\n\n${bullets}`)
    : `${current.trimEnd()}${current.trim() ? "\n\n" : ""}${MEMORY_HEADING}\n\n${bullets}\n`;
  writeFileSync(claudeMdPath(workspacePath), next);
  return { saved: cleanLines.length, file: claudeMdPath(workspacePath) };
};
