// Salas de grupo de verdad: el chat de la sala lo lleva un moderador que no habla por los bots. Cuando le toca a uno,
// llama a sala.turno_de y ese bot contesta con su propio Claude, desde su carpeta (su SOUL.md, MEMORY.md, AGENTS.md,
// habilidades y conectores) y en su propia sesión de esa sala, que se retoma en el turno siguiente. Si un bot nombra
// a otro con @, el moderador le pasa el turno.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { relative } from "node:path";
import { createSdkMcpServer, query, tool } from "@anthropic-ai/claude-agent-sdk";
import { botMcpServers, listBotGroups, listBots, updateBotGroup } from "./bots.mjs";

const { z } = await import(pathToFileURL(createRequire(import.meta.resolve("@anthropic-ai/claude-agent-sdk")).resolve("zod")).href);

const TURNS_PER_RUN = 8;
const TURN_TIMEOUT_MS = 4 * 60_000;
const READ_TOOLS = new Set(["Read", "Glob", "Grep", "LS", "WebFetch", "WebSearch", "TodoWrite"]);
const EDIT_TOOLS = new Set(["Edit", "Write", "MultiEdit", "NotebookEdit"]);

const normal = (text) => String(text ?? "").trim().toLocaleLowerCase().replace(/^@/, "");

export const roomMembers = (group, bots = listBots()) => group.members.flatMap((id) => bots.filter((bot) => bot.id === id));

// A quiénes de la sala nombra un texto con @, sin contar a quien habla.
export const mentionsIn = (text, members, speaker) =>
  members.filter((bot) => bot.id !== speaker.id && new RegExp(`@(${[bot.name, bot.id].map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})(?![\\p{L}\\p{N}])`, "iu").test(text));

// En la sala, un bot conversa: lee, busca, usa sus conectores y anota en su propia carpeta (su memoria). Comandos y
// archivos de afuera quedan para su chat, donde su dueño ve y aprueba.
const botPermission = (bot) => async (toolName, input) => {
  if (READ_TOOLS.has(toolName) || toolName.startsWith("mcp__")) return { behavior: "allow", updatedInput: input };
  const path = String(input?.file_path ?? input?.notebook_path ?? "");
  if (EDIT_TOOLS.has(toolName) && path && !relative(bot.folder, path).startsWith("..")) return { behavior: "allow", updatedInput: input };
  return { behavior: "deny", message: "En la sala solo conversas y anotas en tu carpeta. Si hace falta correr algo, dilo: tu dueño te lo pide en tu chat." };
};

const turnPrompt = ({ group, bot, members, message, context }) =>
  [
    `Estás en la sala «${group.name}» de Workspaces con ${members.filter((member) => member.id !== bot.id).map((member) => member.name).join(", ")}. Tu dueño y los demás leen lo que escribes ahí.`,
    context ? `\nLo último en la sala:\n${context}` : "",
    `\nTe toca a ti: ${message}`,
    "",
    "Responde como tú, en tu voz, corto y en español neutro. Si a otro miembro le toca seguir, nómbralo con @Nombre y dile qué le pasas. No hables por los demás.",
  ].join("\n");

const runTurn = async ({ bot, prompt, resume, model, signal, env }) => {
  const abortController = new AbortController();
  const stop = () => abortController.abort();
  signal?.addEventListener("abort", stop);
  const timer = setTimeout(stop, TURN_TIMEOUT_MS);
  let sessionId = resume ?? null;
  let reply = "";
  try {
    for await (const message of query({
      prompt,
      options: { cwd: bot.folder, ...(resume ? { resume } : {}), ...(model ? { model } : {}), permissionMode: "default", canUseTool: botPermission(bot), mcpServers: botMcpServers(bot.id), abortController, settingSources: ["project", "local"], env, stderr: (data) => process.stderr.write(`[sala · ${bot.name}] ${data}`) },
    })) {
      if (message.session_id) sessionId = message.session_id;
      if (message.type === "result") reply = message.subtype === "success" ? String(message.result ?? "").trim() : "";
    }
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", stop);
  }
  return { reply, sessionId };
};

// El servidor MCP «sala» del moderador. roomSessionId: la sesión de la sala, para que cada bot retome la suya.
// envOf: el mismo entorno que las corridas de Workspaces (el perfil activo y su cuenta).
export const roomServer = ({ groupId, roomSessionId, modelOf, envOf, signal, onTurn = () => {} }) => {
  let turns = 0;
  return createSdkMcpServer({
    name: "sala",
    version: "1.0.0",
    tools: [
      tool(
        "turno_de",
        "Le da el turno a un miembro de la sala: contesta él mismo, con su Claude y su carpeta. Devuelve lo que dijo y a quién nombró con @.",
        {
          bot: z.string().describe("Nombre o id del miembro"),
          mensaje: z.string().describe("Lo que le toca responder: el pedido del dueño o lo que le pasó otro miembro, con sus palabras"),
          contexto: z.string().optional().describe("Lo último de la sala que necesita para responder, en pocas líneas"),
        },
        async ({ bot: who, mensaje, contexto }) => {
          const group = listBotGroups().find((entry) => entry.id === groupId);
          if (!group) return { content: [{ type: "text", text: "Esta sala ya no existe." }], isError: true };
          const members = roomMembers(group);
          const bot = members.find((member) => normal(member.name) === normal(who) || member.id === normal(who));
          if (!bot) return { content: [{ type: "text", text: `«${who}» no está en la sala. Miembros: ${members.map((member) => member.name).join(", ")}.` }], isError: true };
          if (!bot.folder) return { content: [{ type: "text", text: `${bot.name} no tiene carpeta.` }], isError: true };
          turns += 1;
          if (turns > TURNS_PER_RUN) return { content: [{ type: "text", text: `Ya hubo ${TURNS_PER_RUN} turnos con este mensaje: cierra la ronda y deja que el dueño siga.` }], isError: true };
          const key = `${roomSessionId() ?? "nueva"}:${bot.id}`;
          onTurn(bot, "start");
          try {
            const { reply, sessionId } = await runTurn({ bot, prompt: turnPrompt({ group, bot, members, message: mensaje, context: contexto }), resume: group.sessions?.[key], model: modelOf(bot), signal, env: envOf() });
            if (sessionId) updateBotGroup(group.id, { sessions: { ...(listBotGroups().find((entry) => entry.id === group.id)?.sessions ?? {}), [key]: sessionId } });
            const named = mentionsIn(reply, members, bot);
            const text = [`**${bot.name}:** ${reply || "(no contestó)"}`, named.length ? `\n${bot.name} le pasa el turno a ${named.map((member) => member.name).join(" y ")}.` : ""].join("");
            return { content: [{ type: "text", text }] };
          } catch (error) {
            return { content: [{ type: "text", text: `${bot.name} no pudo contestar: ${error instanceof Error ? error.message : String(error)}` }], isError: true };
          } finally {
            onTurn(bot, "end");
          }
        },
      ),
    ],
  });
};
