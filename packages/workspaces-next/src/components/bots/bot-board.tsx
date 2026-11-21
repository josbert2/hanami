import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { type CSSProperties, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { sessionsQuery, workspacesQuery } from "@/api/queries";
import type { Session } from "@/api/types";
import { useRunsStore } from "@/live/runs-store";
import { relativeTime } from "@/utils/relative-time";
import { EyeIcon, MoonIcon, SearchIcon, TimerIcon } from "./bot-icons";
import { BotIntro } from "./bot-intro";
import { type Bot, BOT_DEFAULT_COLOR, DEFAULT_AUTOMATIONS, botImage, openBotPanel, useBot } from "./bots-query";

// Tablero del bot (mockup manual-20261120-bots, «el bot como tablero»): en su inicio, cada chat es una tarjeta en
// «Te necesita», «Trabajando» o «Hecho». Se filtra por tipo de chat (tuyos o de sus automatizaciones), por texto y
// por período. Sin chats todavía, se ve su saludo.

type ChatKind = "todos" | "mios" | "automatizaciones";
type Period = "hoy" | "semana" | "todo";

const AUTOMATION_TITLES = [/^Mirar alrededor/i, /^Ordenar la memoria/i, /^Automatización «/i];
const isAutomation = (session: Session) => AUTOMATION_TITLES.some((pattern) => pattern.test(session.title));
const DAY_MS = 86_400_000;
const PERIOD_LABEL: Record<Period, string> = { hoy: "Hecho hoy", semana: "Hecho esta semana", todo: "Hecho" };
const startOfToday = () => new Date().setHours(0, 0, 0, 0);

// La próxima vez que corre una de sus automatizaciones: la que manda el servidor o, en los bots sin guardar, las dos de
// siempre con sus horarios.
const nextAutomation = (bot: Bot) => {
  const now = new Date();
  const slots = (bot.automations ?? DEFAULT_AUTOMATIONS)
    .filter((automation) => automation.active && (automation.nextRunAt || automation.kind === "look" || automation.kind === "memory"))
    .map((automation) => {
      if (automation.nextRunAt) return new Date(automation.nextRunAt);
      const slot = new Date(now);
      slot.setHours(automation.kind === "look" ? 9 : 23, 0, 0, 0);
      while (slot <= now || (automation.kind === "memory" && slot.getDay() !== 0)) slot.setDate(slot.getDate() + 1);
      return slot;
    })
    .sort((a, b) => a.getTime() - b.getTime());
  const next = slots[0];
  if (!next) return null;
  const isToday = next.toDateString() === now.toDateString();
  const time = next.toLocaleTimeString("es", { hour: "numeric", minute: "2-digit" });
  return isToday ? time : `${next.toLocaleDateString("es", { weekday: "short" })} ${time}`;
};

export const BotBoard = ({ botId }: { botId: string }) => {
  const bot = useBot(botId);
  const navigate = useNavigate();
  const sessions = useQuery({ ...sessionsQuery(bot?.workspaceId ?? ""), enabled: Boolean(bot?.workspaceId) });
  const runs = useRunsStore(useShallow((state) => Object.values(state.runs).filter((run) => run.workspaceId === bot?.workspaceId && (run.state === "working" || run.state === "approval"))));
  const archived = new Set(useQuery(workspacesQuery).data?.find((workspace) => workspace.id === bot?.workspaceId)?.archivedSessions ?? []);
  const [kind, setKind] = useState<ChatKind>("todos");
  const [period, setPeriod] = useState<Period>("hoy");
  const [query, setQuery] = useState("");
  if (!bot) return null;
  const all = [...(sessions.data ?? [])].filter((session) => !archived.has(session.sessionId)).sort((a, b) => b.lastModified - a.lastModified);
  if (!sessions.isLoading && !all.length && !runs.length) return <BotIntro botId={botId} />;

  const words = query.trim().toLowerCase();
  const matches = (session: Session) => (kind === "todos" || (kind === "automatizaciones") === isAutomation(session)) && (!words || session.title.toLowerCase().includes(words));
  const runOf = (session: Session) => runs.find((run) => run.sessionId === session.sessionId);
  const since = period === "hoy" ? startOfToday() : period === "semana" ? Date.now() - 7 * DAY_MS : 0;
  const shown = all.filter(matches);
  const columns = [
    { id: "necesita", label: "Te necesita", cards: shown.filter((session) => runOf(session)?.state === "approval") },
    { id: "trabajando", label: "Trabajando", cards: shown.filter((session) => runOf(session)?.state === "working") },
    { id: "hecho", label: PERIOD_LABEL[period], cards: shown.filter((session) => !runOf(session) && session.lastModified >= since) },
  ];
  const open = (session: Session) => {
    if (!bot.workspaceId) return;
    void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId: bot.workspaceId, sessionId: session.sessionId } });
    openBotPanel(bot.id);
  };
  const next = nextAutomation(bot);
  const counts = { todos: all.length, mios: all.filter((session) => !isAutomation(session)).length, automatizaciones: all.filter(isAutomation).length };

  return (
    <div className="bot-board" style={{ "--bot-color": bot.color ?? BOT_DEFAULT_COLOR } as CSSProperties}>
      <header className="bot-board-head">
        <span className="bot-board-mascot">
          <img src={botImage(bot)} alt="" />
        </span>
        <span className="bot-board-title">
          <strong>{bot.name}</strong>
          <em>{bot.description?.trim() || "Tu bot · corre con Claude Code en este equipo"}</em>
        </span>
        {next ? (
          <span className="bot-board-next" title="La próxima corrida de sus automatizaciones">
            <TimerIcon />
            Próxima: {next}
          </span>
        ) : null}
      </header>

      <div className="bot-board-filters">
        <div className="bot-board-chips" role="radiogroup" aria-label="Qué chats">
          {(
            [
              ["todos", "Todos"],
              ["mios", "Tuyos"],
              ["automatizaciones", "Automatizaciones"],
            ] as const
          ).map(([id, label]) => (
            <button key={id} type="button" role="radio" aria-checked={kind === id} onClick={() => setKind(id)}>
              {label}
              <span>{counts[id]}</span>
            </button>
          ))}
        </div>
        <label className="bot-board-search">
          <SearchIcon />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filtrar chats" aria-label="Filtrar chats" />
        </label>
        <select className="bot-board-period" value={period} onChange={(event) => setPeriod(event.target.value as Period)} aria-label="Período de lo hecho">
          <option value="hoy">Hoy</option>
          <option value="semana">Esta semana</option>
          <option value="todo">Todo</option>
        </select>
      </div>

      <div className="bot-board-columns">
        {columns.map((column) => (
          <section key={column.id} className="bot-board-column" data-column={column.id} aria-label={column.label}>
            <p className="bot-board-column-head">
              {column.label}
              <span>{column.cards.length}</span>
            </p>
            {column.cards.map((session) => {
              const run = runOf(session);
              const isAuto = isAutomation(session);
              return (
                <div key={session.sessionId} className="bot-board-card">
                  <button type="button" className="bot-board-card-main" onClick={() => open(session)}>
                    <strong>{session.title || "Chat sin título"}</strong>
                    <em>
                      {isAuto ? (/^Mirar/i.test(session.title) ? <EyeIcon /> : <MoonIcon />) : null}
                      {run?.state === "approval" ? "Espera tu permiso" : run ? run.activity || "Trabajando" : `${relativeTime(session.lastModified)}${isAuto ? " · Automatización" : ""}`}
                    </em>
                  </button>
                  {run?.state === "approval" ? (
                    <div className="bot-board-card-actions">
                      <button type="button" className="is-primary" onClick={() => open(session)}>
                        Responder
                      </button>
                    </div>
                  ) : null}
                </div>
              );
            })}
            {!column.cards.length ? <p className="bot-board-empty">{column.id === "necesita" ? "Nada te espera." : column.id === "trabajando" ? "No está trabajando." : "Nada en este período."}</p> : null}
          </section>
        ))}
      </div>
    </div>
  );
};
