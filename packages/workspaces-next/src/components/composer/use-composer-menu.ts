import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { MENU_LIMIT } from "./composer-constants";
import { botImage, botsQuery } from "@/components/bots/bots-query";
import { workflowRunsAllQuery } from "@/components/views/workflows/workflows-api";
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

// The design collections (~/.claude/skills/dashboard-ui…) say so at the start of their description.
export const esColeccion = (command: { description?: string }) => /^Colecci[oó]n de dise[nñ]o\b/i.test(command.description ?? "");

// Sin tildes ni mayúsculas, para que «diseno» encuentre «Diseño».
export const fold = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const searchTerms = (query: string) => fold(query).split(/[\s:/-]+/).filter(Boolean);

// Cada palabra tiene que aparecer en el nombre o la descripción; pesa más si está en el nombre y más aún al inicio.
const matchScore = (command: { name: string; description?: string }, terms: string[]) => {
  if (!terms.length) return 1;
  const name = fold(command.name);
  const description = fold(command.description ?? "");
  let score = 0;
  for (const term of terms) {
    if (name.startsWith(term) || name.includes(`:${term}`) || name.includes(`-${term}`)) score += 100;
    else if (name.includes(term)) score += 60;
    else if (description.includes(term)) score += 10;
    else return 0;
  }
  return score;
};

// El menú «/» se desplaza: con 9 no entraban todos los workflows.
const SLASH_MENU_LIMIT = 40;
// Recientes: los últimos workflows que corriste, arriba de la lista mientras no buscas nada más que «/workflow».
const RECENT_WORKFLOWS = 3;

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
      // «/workflow:» lista solo workflows; lo que sigue busca en su nombre y sus pasos.
      const onlyWorkflows = needle.startsWith("workflow:");
      const terms = searchTerms(onlyWorkflows ? needle.slice("workflow:".length) : needle);
      const pool = onlyWorkflows ? commands.filter((command) => command.name.startsWith("workflow:")) : commands;
      const rows: MenuRow[] = pool
        .map((command) => ({ command, score: matchScore(command, terms) }))
        .filter((entry) => entry.score > 0)
        .sort((first, second) => second.score - first.score)
        .map(({ command }) => ({
          kind: "command",
          icon: command.source.startsWith("Skill") ? "skill" : "command",
          name: `/${command.name}`,
          insert: `/${command.name} `,
          description: command.description,
          tag: esColeccion(command) ? "Colección" : command.source,
          coleccion: esColeccion(command),
          terms,
        }));
      // «/work», «/workflow» o «/workflow:» sin búsqueda: los 3 últimos que corriste van primero, con su sección.
      const isBrowsingWorkflows = onlyWorkflows ? terms.length === 0 : needle.length >= 3 && "workflow:".startsWith(needle);
      if (!isBrowsingWorkflows) return rows;
      const runs = await queryClient.fetchQuery({ ...workflowRunsAllQuery, staleTime: 10_000 }).catch(() => []);
      const recentIds = [...new Set([...runs].sort((first, second) => second.startedAt - first.startedAt).map((run) => run.workflowId))];
      const recent = recentIds.flatMap((id) => rows.find((row) => row.name === `/workflow:${id}`) ?? []).slice(0, RECENT_WORKFLOWS);
      if (!recent.length) return rows;
      const rest = rows.filter((row) => !recent.includes(row));
      return [...recent.map((row, index) => ({ ...row, ...(index === 0 ? { section: "Recientes" } : {}) })), ...rest.map((row, index) => ({ ...row, ...(index === 0 ? { section: "Todos" } : {}) }))];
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
        rows: rows.slice(0, token.kind === "slash" ? SLASH_MENU_LIMIT : MENU_LIMIT),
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
