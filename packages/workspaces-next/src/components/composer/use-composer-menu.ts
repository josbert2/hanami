import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { MENU_LIMIT } from "./composer-constants";
import { botImage, botsQuery } from "@/components/bots/bots-query";
import { agentLibraryQuery, mentionsQuery, slashCommandsQuery } from "./composer-queries";
import type { MenuKind, MenuRow, MenuToken } from "./composer-types";
import { agentAppliesTo } from "./utils/compose-message-text";
import { menuTokenAt } from "./utils/menu-token";

export interface ComposerMenuState {
  kind: MenuKind | null;
  query: string;
  rows: MenuRow[];
  active: number;
  isEngaged: boolean;
}

// Built in (handled by the composer, never sent): a question on the side, in the "Al margen" sheet.
const BTW_COMMAND = { name: "btw", description: "Pregunta al margen, sin tocar el hilo ni cortar a Claude", source: "Lens" };

const CLOSED_MENU: ComposerMenuState = { kind: null, query: "", rows: [], active: 0, isEngaged: false };

// "/" lists commands and skills; "@" lists agents, "attach an image", apps (MCP) and project files.
export const useComposerMenu = (workspaceId: string) => {
  const queryClient = useQueryClient();
  const [menu, setMenu] = useState<ComposerMenuState>(CLOSED_MENU);
  const requestIdRef = useRef(0);

  const rowsFor = async (token: MenuToken): Promise<MenuRow[]> => {
    const needle = token.query.toLowerCase();
    if (token.kind === "slash") {
      const commands = [BTW_COMMAND, ...(await queryClient.fetchQuery(slashCommandsQuery(workspaceId))).filter((command) => command.name !== BTW_COMMAND.name)];
      const startsWith = commands.filter((command) => command.name.toLowerCase().startsWith(needle));
      const contains = commands.filter((command) => !startsWith.includes(command) && command.name.toLowerCase().includes(needle));
      return [...startsWith, ...contains].map((command) => ({
        kind: "command",
        icon: command.source.startsWith("Skill") ? "skill" : "command",
        name: `/${command.name}`,
        insert: `/${command.name} `,
        description: command.description,
        tag: command.source,
      }));
    }
    const [found, library, botList] = await Promise.all([
      queryClient.fetchQuery(mentionsQuery(workspaceId, token.query)),
      queryClient.fetchQuery(agentLibraryQuery).catch(() => []),
      queryClient.fetchQuery(botsQuery).then((result) => result.bots).catch(() => []),
    ]);
    // Bots van con «@bot:» para no chocar con los agentes, que usan «@id». «@bot:» solo lista bots.
    const botNeedle = needle.replace(/^bot:?/, "");
    const bots = botList.filter((bot) => bot.active !== false && bot.workspaceId !== workspaceId && `bot:${bot.id} ${bot.name} ${bot.description ?? ""}`.toLowerCase().includes(botNeedle));
    const botRows = bots.map((bot): MenuRow => ({ kind: "bot", image: botImage(bot), color: bot.color, name: bot.name, insert: `@bot:${bot.id} `, description: bot.description || "Le pasa la tarea a este bot", tag: "Bot" }));
    if (needle.startsWith("bot:")) return botRows;
    const agents = library.filter((agent) => agentAppliesTo(agent, workspaceId) && `${agent.id} ${agent.name} ${agent.label ?? ""}`.toLowerCase().includes(needle));
    return [
      ...agents.map((agent): MenuRow => ({ kind: "agent", avatar: agent.avatar, name: agent.name, insert: `@${agent.id} `, description: agent.label || agent.description, tag: "Agente" })),
      ...botRows,
      ...("adjuntar imagen".includes(needle) ? [{ kind: "attach", icon: "attach", name: "Adjuntar imagen", description: "Desde tu computador" } satisfies MenuRow] : []),
      ...found.apps.map((app): MenuRow => ({ kind: "app", icon: "app", name: app.name, insert: `@${app.name} `, description: "App conectada (MCP)", tag: app.scope })),
      ...found.files.map((file): MenuRow => ({
        kind: "file",
        icon: "file",
        name: file.split("/").pop() ?? file,
        insert: `@${file} `,
        description: file.includes("/") ? file.slice(0, file.lastIndexOf("/")) : "",
      })),
    ];
  };

  const update = async (text: string, caret: number) => {
    const token = menuTokenAt(text, caret);
    const requestId = ++requestIdRef.current;
    if (!token) return setMenu(CLOSED_MENU);
    const rows = await rowsFor(token);
    if (requestId !== requestIdRef.current) return;
    setMenu((current) => {
      const isSameMenu = current.kind === token.kind && current.query === token.query;
      return {
        kind: token.kind,
        query: token.query,
        rows: rows.slice(0, MENU_LIMIT),
        active: isSameMenu ? current.active : 0,
        isEngaged: isSameMenu ? current.isEngaged : false,
      };
    });
  };

  const close = () => {
    requestIdRef.current++;
    setMenu(CLOSED_MENU);
  };
  const step = (direction: 1 | -1) =>
    setMenu((current) => (current.rows.length ? { ...current, active: (current.active + direction + current.rows.length) % current.rows.length, isEngaged: true } : current));
  const hover = (rowIndex: number) => setMenu((current) => ({ ...current, active: rowIndex, isEngaged: true }));
  const disengage = () => setMenu((current) => ({ ...current, isEngaged: false }));

  return { menu, update, close, step, hover, disengage };
};
