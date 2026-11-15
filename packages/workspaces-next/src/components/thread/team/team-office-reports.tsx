import { CLOSE_X_PATHS } from "@/components/icons/close-x";
import type { TeamAgent, TeamLogEntry, TeamSnapshot } from "@/api/team";
import { Face } from "./team-chat";
import { agentFace, agentName } from "./team-names";

const MINUTE_MS = 60_000;

const startOfToday = () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today.getTime();
};

const minutesText = (milliseconds: number) => {
  const minutes = Math.round(milliseconds / MINUTE_MS);
  return minutes < 1 ? "menos de 1 min" : `${minutes} min`;
};

interface AgentDay {
  agent: TeamAgent;
  done: number;
  failed: number;
  stopped: number;
  averageMs: number | null;
}

// Today's numbers per agent from the team log: tasks finished, failed and stopped, and how long they took on average
// (from «took» to how it ended).
const dayOf = (team: TeamSnapshot): AgentDay[] => {
  const since = startOfToday();
  const today = team.log.filter((entry) => entry.at >= since);
  return team.agents.map((agent) => {
    const mine = today.filter((entry) => entry.agent === agent.number);
    const durations: number[] = [];
    let startedAt: number | null = null;
    for (const entry of mine) {
      if (entry.kind === "took") startedAt = entry.at;
      if ((entry.kind === "done" || entry.kind === "failed" || entry.kind === "stopped") && startedAt !== null) {
        durations.push(entry.at - startedAt);
        startedAt = null;
      }
    }
    return {
      agent,
      done: mine.filter((entry) => entry.kind === "done").length,
      failed: mine.filter((entry) => entry.kind === "failed").length,
      stopped: mine.filter((entry) => entry.kind === "stopped").length,
      averageMs: durations.length ? durations.reduce((sum, value) => sum + value, 0) / durations.length : null,
    };
  });
};

// Tablero del día, in the office's sidebar.
export const TeamDayBoard = ({ team }: { team: TeamSnapshot }) => {
  const days = dayOf(team);
  const total = days.reduce((sum, day) => sum + day.done, 0);
  return (
    <div className="tob">
      <div className="tob-total">
        <b>{total}</b>
        <span>{total === 1 ? "tarea terminada hoy" : "tareas terminadas hoy"}</span>
      </div>
      {days.map((day) => (
        <div key={day.agent.number} className="tob-row">
          <Face who={agentFace(day.agent)} />
          <span className="tob-name">{agentName(day.agent)}</span>
          <span className="tob-stats">
            <i className="is-done">{day.done} listas</i>
            {day.failed ? <i className="is-failed">{day.failed} fallidas</i> : null}
            {day.stopped ? <i>{day.stopped} detenidas</i> : null}
            <i className="is-time">{day.averageMs === null ? "sin tiempos" : `${minutesText(day.averageMs)} c/u`}</i>
          </span>
        </div>
      ))}
      {!total && days.every((day) => !day.failed && !day.stopped) ? <span className="toa-muted">Todavía no hay tareas hoy. Asigna una desde el plan o el chat del equipo.</span> : null}
    </div>
  );
};

const lastEntry = (log: readonly TeamLogEntry[], number: number) => [...log].reverse().find((entry) => entry.agent === number && entry.kind !== "you");

const meetingLine = (agent: TeamAgent, entry: TeamLogEntry | undefined) => {
  if (agent.state === "working") return `Trabajando en: ${agent.task ?? "una tarea"}`;
  if (agent.state === "approval" || agent.state === "question") return "Te está esperando";
  if (!entry) return "Todavía sin tareas";
  const reply = entry.reply?.split("\n").map((line) => line.trim()).find(Boolean);
  if (entry.kind === "done") return reply ? `Terminó «${entry.text}»: ${reply}` : `Terminó «${entry.text}»`;
  if (entry.kind === "failed") return `Se trabó en «${entry.text}»${reply ? `: ${reply}` : ""}`;
  if (entry.kind === "stopped") return `Detuvo «${entry.text}»`;
  return `Tomó «${entry.text}»`;
};

// La reunión: everyone in the meeting room, and a short round of what each one did.
export const TeamMeeting = ({ team, onFocusAgent, onClose }: { team: TeamSnapshot; onFocusAgent: (agent: TeamAgent) => void; onClose: () => void }) => (
  <section className="tom" aria-label="Reunión del equipo">
    <header>
      <b>Reunión del equipo</b>
      <button type="button" className="toa-icon" aria-label="Terminar la reunión" onClick={onClose}>
        <svg fill="none" viewBox="0 0 14 14" aria-hidden="true">
          {CLOSE_X_PATHS}
        </svg>
      </button>
    </header>
    <ul>
      {team.agents.map((agent) => (
        <li key={agent.number}>
          <Face who={agentFace(agent)} size="lg" />
          <span>
            <b>{agentName(agent)}</b>
            <button type="button" className="tom-line" onClick={() => onFocusAgent(agent)}>
              {meetingLine(agent, lastEntry(team.log, agent.number))}
            </button>
          </span>
        </li>
      ))}
    </ul>
    <button type="button" className="toa-primary" onClick={onClose}>
      Terminar la reunión
    </button>
  </section>
);
