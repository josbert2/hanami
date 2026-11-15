import { CLOSE_X_PATHS } from "@/components/icons/close-x";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type KeyboardEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { assignTeamTasks, messageTeamAgent, type TeamAgent, type TeamLogEntry, type TeamSnapshot, teamQueryKey, removeTeamQueued } from "@/api/team";
import { notify } from "@/components/notify/notify";
import { answerPermission, sessionItemsQuery } from "@/components/thread/thread-queries";
import { useThreadStore } from "@/components/thread/thread-store";
import type { ThreadItem } from "@/components/thread/thread-types";
import { useRunsStore } from "@/live/runs-store";
import { agentFace, agentName, faceOfNumber, nameOfNumber, parseMention } from "./team-names";
import { type CharacterRef, faceStyle, useMyCharacter } from "./team-characters";
import { TeamCustomize } from "./team-customize";
import { TeamRoomCard } from "./team-room-card";
import { useTeamOfficeStore } from "./team-office-store";
import type { TeamRoom } from "./team-rooms";

export type TeamChatTab = "team" | number;

interface PendingPermission {
  id: string;
  runId: string;
  toolName: string;
  summary?: string;
  canAlwaysAllow?: boolean;
}

const MINUTE_MS = 60_000;
const AGENT_FEED_LIMIT = 30;
const NO_ITEMS: ThreadItem[] = [];
const QUESTION_TOOLS = new Set(["AskUserQuestion", "ExitPlanMode"]);


const clock = (at: number) => new Date(at).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" });
const minutesSince = (startedAt: number | null) => (startedAt ? Math.max(0, Math.floor((Date.now() - startedAt) / MINUTE_MS)) : 0);

type BadgeKind = "arc" | "fill" | "diamond" | "dot";
export const badgeOf = (agent: TeamAgent): BadgeKind => {
  if (agent.waitingFor || agent.state === "approval" || agent.state === "question") return "fill";
  if (agent.state === "error" || agent.lastState === "error") return "diamond";
  if (agent.state === "working") return "arc";
  return "dot";
};

// "me" is your own look (Tu personaje), the rest an agent's.
export const Face = ({ who, size = "", badge }: { who: CharacterRef; size?: "" | "xs" | "lg" | "xl"; badge?: BadgeKind | null }) => {
  const mine = useMyCharacter();
  return (
    <span className={`tc-face${size ? ` is-${size}` : ""}`} style={faceStyle(who === "me" ? mine : who)} aria-hidden="true">
      {badge ? <i className={`tc-bd is-${badge}`} /> : null}
    </span>
  );
};

const stateWords = (agent: TeamAgent) => {
  if (agent.waitingFor) return { tone: "wait", text: `Espera a ${agent.waitingFor.label}` };
  if (agent.state === "approval") return { tone: "wait", text: "Espera tu permiso" };
  if (agent.state === "question") return { tone: "wait", text: "Te hizo una pregunta" };
  if (agent.state === "error" || agent.lastState === "error") return { tone: "err", text: "Falló" };
  if (agent.state === "working") return { tone: "work", text: "Trabajando" };
  return { tone: "free", text: "Libre" };
};

const Composer = ({ placeholder, target, onSend, extra }: { placeholder: string; target?: ReactNode; onSend: (text: string) => Promise<void>; extra?: ReactNode }) => {
  const [text, setText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const send = async () => {
    const message = text.trim();
    if (!message || isSending) return;
    setIsSending(true);
    try {
      await onSend(message);
      setText("");
    } finally {
      setIsSending(false);
    }
  };
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void send();
    }
  };
  return (
    <div className="tc-comp">
      <textarea className="tc-input" rows={2} value={text} placeholder={placeholder} onChange={(event) => setText(event.target.value)} onKeyDown={onKeyDown} />
      <div className="tc-comp-row">
        {target}
        {extra}
        <span className="tc-grow" />
        <button type="button" className="tc-send" aria-label="Enviar" disabled={!text.trim() || isSending} onClick={() => void send()}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 12h13M13 6l6 6-6 6" />
          </svg>
        </button>
      </div>
    </div>
  );
};

const logLine = (entry: TeamLogEntry, team: TeamSnapshot) => {
  const who = entry.agent ? nameOfNumber(team, entry.agent) : "el primer libre";
  if (entry.kind === "took") return { system: `${who} tomó «${entry.text}»` };
  if (entry.kind === "stopped") return { system: `${who} se detuvo` };
  return null;
};

const TeamFeedEntry = ({ entry, team }: { entry: TeamLogEntry; team: TeamSnapshot }) => {
  const system = logLine(entry, team);
  if (system) {
    return (
      <div className="tc-sys">
        <span className="tc-sys-line" />
        <span>{system.system}</span>
        <span className="tc-sys-line" />
      </div>
    );
  }
  const isYou = entry.kind === "you";
  return (
    <div className="tc-msg">
      <Face who={isYou ? "me" : faceOfNumber(team, entry.agent ?? 1)} size="lg" />
      <div className="tc-mb">
        <div className="tc-mh">
          <b>{isYou ? "Tú" : nameOfNumber(team, entry.agent ?? 1)}</b>
          {isYou ? <span className="tc-to">→ {entry.agent ? nameOfNumber(team, entry.agent) : "primer libre"}</span> : null}
          <time>{clock(entry.at)}</time>
        </div>
        <p>
          {entry.kind === "done" ? <span className="tc-ok">Terminé </span> : null}
          {entry.kind === "failed" ? <span className="tc-err">Me trabé en </span> : null}
          {isYou ? entry.text : `«${entry.text}»`}
        </p>
        {entry.reply ? <p className="tc-reply">{entry.reply}</p> : null}
      </div>
    </div>
  );
};

const useAutoScroll = (dependency: unknown) => {
  const feedRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const feed = feedRef.current;
    if (feed) feed.scrollTop = feed.scrollHeight;
  }, [dependency]);
  return feedRef;
};

const TeamChannel = ({ team, sessionId, workspaceId, title }: { team: TeamSnapshot; sessionId: string; workspaceId: string; title: string }) => {
  const queryClient = useQueryClient();
  // An older server sends the team without its log.
  const log = team.log ?? [];
  const feedRef = useAutoScroll(log.length);
  const firstFree = team.agents.find((agent) => agent.state === "idle" && !agent.waitingFor);
  const send = async (raw: string) => {
    const { agent, text } = parseMention(team, raw);
    if (!text) return;
    try {
      queryClient.setQueryData(teamQueryKey(sessionId), await assignTeamTasks(sessionId, { workspaceId, title, tasks: [text], agent }));
    } catch (error) {
      notify({ kind: "error", title: "No pude mandar la tarea", body: error instanceof Error ? error.message : "" });
    }
  };
  return (
    <>
      <div className="tc-feed" ref={feedRef}>
        {log.length ? (
          log.map((entry) => <TeamFeedEntry key={entry.id} entry={entry} team={team} />)
        ) : (
          <div className="tc-hello">
            <div className="tc-hello-faces">
              {team.agents.map((agent) => (
                <Face key={agent.number} who={agentFace(agent)} badge="dot" />
              ))}
            </div>
            <p>
              <b>Tu equipo está listo.</b> Escribe una tarea y la toma el primero libre, o usa <b>@2</b> para dársela a Agente 2. También puedes asignarlas desde el plan.
            </p>
          </div>
        )}
      </div>
      {team.queue.length ? (
        <div className="tc-queue">
          <div className="tc-queue-head">
            <b>En cola</b>
            <span>se toman apenas alguien se libere</span>
          </div>
          {team.queue.map((item, index) => (
            <div key={item.id} className="tc-queue-row">
              <span className="tc-queue-index">{index + 1}º</span>
              <span className="tc-queue-text">{item.text}</span>
              {item.agent ? <span className="tc-queue-for">{nameOfNumber(team, item.agent)}</span> : null}
              <button type="button" className="tc-icon" aria-label="Sacar de la cola" onClick={() => void removeTeamQueued(sessionId, item.id).then((next) => queryClient.setQueryData(teamQueryKey(sessionId), next))}>
                <svg fill="none" viewBox="0 0 14 14" aria-hidden="true">
                  {CLOSE_X_PATHS}
                </svg>
              </button>
            </div>
          ))}
        </div>
      ) : null}
      <Composer
        placeholder="Escribe una tarea. Usa @2 o @nombre para elegir a quién · Esc vuelve a caminar"
        onSend={send}
        target={
          <span className="tc-target">
            Para: {firstFree ? <Face who={agentFace(firstFree)} size="xs" /> : null}
            <b>{firstFree ? "primer libre" : "la cola"}</b>
            {firstFree ? <span className="tc-dim">· {agentName(firstFree)}</span> : null}
          </span>
        }
      />
    </>
  );
};

const AgentFeedItem = ({ item, agent }: { item: ThreadItem; agent: TeamAgent }) => {
  if (item.kind === "tool") {
    return (
      <div className="tc-tool">
        <span>{item.name}</span>
        {item.summary ? <code>{item.summary}</code> : null}
      </div>
    );
  }
  if (item.kind !== "text") return null;
  const isYou = item.role === "user";
  return (
    <div className="tc-msg">
      <Face who={isYou ? "me" : agentFace(agent)} size="lg" />
      <div className="tc-mb">
        <div className="tc-mh">
          <b>{isYou ? "Tú" : agentName(agent)}</b>
          {item.at ? <time>{clock(item.at)}</time> : null}
        </div>
        <p>{item.text.length > 600 ? `${item.text.slice(0, 600)}…` : item.text}</p>
      </div>
    </div>
  );
};

const AgentChat = ({ agent, team, sessionId, workspaceId, onOpenSession }: { agent: TeamAgent; team: TeamSnapshot; sessionId: string; workspaceId: string; onOpenSession: (agent: TeamAgent) => void }) => {
  const queryClient = useQueryClient();
  const agentSessionId = agent.sessionId ?? "";
  const isLoaded = useThreadStore((state) => (agentSessionId ? Boolean(state.loadedKeys[agentSessionId]) : true));
  useQuery({ ...sessionItemsQuery(workspaceId, agentSessionId), enabled: Boolean(agentSessionId && !isLoaded) });
  const items = useThreadStore((state) => (agentSessionId ? (state.itemsByKey[agentSessionId] ?? NO_ITEMS) : NO_ITEMS));
  const live = useThreadStore((state) => (agent.runId ? state.streamingByRun[agent.runId] : undefined));
  const shown = items.filter((item) => item.kind === "text" || item.kind === "tool").slice(-AGENT_FEED_LIMIT);
  const feedRef = useAutoScroll(`${shown.length}:${live?.length ?? 0}`);
  const [when, setWhen] = useState<"after" | "now">("after");
  const [isCustomizing, setIsCustomizing] = useState(() => useTeamOfficeStore.getState().customizing === agent.number);
  // A desk's «Personalizar puesto» on the map: open this slot's settings here.
  const requested = useTeamOfficeStore((state) => state.customizing);
  useEffect(() => {
    if (requested !== agent.number) return;
    setIsCustomizing(true);
    useTeamOfficeStore.getState().customize(null);
  }, [agent.number, requested]);
  const words = stateWords(agent);
  const isBusy = agent.state !== "idle" || Boolean(agent.waitingFor);

  const send = async (text: string) => {
    try {
      const next = when === "now" || !isBusy ? await messageTeamAgent(sessionId, agent.number, { workspaceId, text }) : await assignTeamTasks(sessionId, { workspaceId, title: "", tasks: [text], agent: agent.number });
      queryClient.setQueryData(teamQueryKey(sessionId), next);
    } catch (error) {
      notify({ kind: "error", title: `No pude escribirle a ${agentName(agent)}`, body: error instanceof Error ? error.message : "" });
    }
  };

  return (
    <>
      <div className="tc-agent-head">
        <Face who={agentFace(agent)} size="xl" badge={badgeOf(agent)} />
        <div className="tc-agent-meta">
          <b>{agentName(agent)}</b>
          <span>
            <span className={`tc-tone is-${words.tone}`}>{words.text}</span>
            {isBusy && agent.startedAt ? <span className="tc-dim"> · {minutesSince(agent.startedAt)} min</span> : null}
          </span>
          {agent.task ? <span className="tc-dim tc-ell">{agent.task}</span> : null}
        </div>
        <span className="tc-agent-actions">
          <button type="button" className="tc-btn is-ghost" aria-expanded={isCustomizing} onClick={() => setIsCustomizing((open) => !open)}>
            Personalizar
          </button>
          {agent.sessionId ? (
            <button type="button" className="tc-btn is-ghost" onClick={() => onOpenSession(agent)}>
              Abrir sesión
            </button>
          ) : null}
        </span>
      </div>
      {isCustomizing ? <TeamCustomize agent={agent} sessionId={sessionId} workspaceId={workspaceId} onDone={() => setIsCustomizing(false)} /> : null}
      <div className="tc-feed" ref={feedRef}>
        {!agent.sessionId ? (
          <div className="tc-hello">
            <p>
              <b>{agentName(agent)} todavía no tuvo tareas.</b> Escríbele abajo y arranca con eso.
            </p>
          </div>
        ) : !isLoaded ? (
          <div className="tc-skeleton">
            <span />
            <span />
            <span />
          </div>
        ) : (
          shown.map((item) => <AgentFeedItem key={item.id} item={item} agent={agent} />)
        )}
        {live ? (
          <div className="tc-msg">
            <Face who={agentFace(agent)} size="lg" />
            <div className="tc-mb">
              <div className="tc-mh">
                <b>{agentName(agent)}</b>
              </div>
              <p>{live.length > 600 ? `…${live.slice(-600)}` : live}</p>
            </div>
          </div>
        ) : agent.state === "working" ? (
          <div className="tc-msg">
            <Face who={agentFace(agent)} size="lg" />
            <div className="tc-mb tc-typing-row">
              <span className="tc-dots">
                <i />
                <i />
                <i />
              </span>
              <span className="tc-dim">{agent.activity ?? `${agentName(agent)} está trabajando`}</span>
            </div>
          </div>
        ) : null}
      </div>
      <Composer
        placeholder={`Escribe a ${agentName(agent)}: más trabajo o una corrección · Esc vuelve a caminar`}
        onSend={send}
        extra={
          isBusy ? (
            <span className="tc-seg" role="radiogroup" aria-label="Cuándo">
              <button type="button" role="radio" aria-checked={when === "after"} onClick={() => setWhen("after")}>
                Cuando termine
              </button>
              <button type="button" role="radio" aria-checked={when === "now"} onClick={() => setWhen("now")}>
                Ahora
              </button>
            </span>
          ) : null
        }
      />
      {team.queue.some((item) => item.agent === agent.number) ? (
        <div className="tc-agent-queue">{team.queue.filter((item) => item.agent === agent.number).length} en cola para {agentName(agent)}</div>
      ) : null}
    </>
  );
};

// What waits for you: the first agent's permission or question, fixed on top until it's answered.
const PermissionPin = ({ team, onOpenSession }: { team: TeamSnapshot; onOpenSession: (agent: TeamAgent) => void }) => {
  const permissions = useRunsStore((state) => state.permissions);
  const pending = Object.values(permissions) as PendingPermission[];
  const match = team.agents.map((agent) => ({ agent, permission: pending.find((permission) => agent.runId && permission.runId === agent.runId) })).find((entry) => entry.permission);
  const [isAnswering, setIsAnswering] = useState(false);
  if (!match?.permission) return null;
  const { agent, permission } = match;
  const isQuestion = QUESTION_TOOLS.has(permission.toolName);
  const answer = (choice: string) => {
    setIsAnswering(true);
    void answerPermission(permission.id, { choice }).finally(() => setIsAnswering(false));
  };
  return (
    <div className="tc-pin" role="region" aria-label="Te necesita">
      <div className="tc-pin-head">
        <Face who={agentFace(agent)} size="lg" badge="fill" />
        <div>
          <b>{agentName(agent)}</b> <span className="tc-tone is-wait">{isQuestion ? "te hizo una pregunta" : "espera tu permiso"}</span>
          {agent.task ? <div className="tc-dim tc-ell">{agent.task}</div> : null}
        </div>
      </div>
      {permission.summary ? <code className="tc-cmd">{permission.summary}</code> : <code className="tc-cmd">{permission.toolName}</code>}
      <div className="tc-acts">
        {isQuestion ? (
          <button type="button" className="tc-btn is-main" onClick={() => onOpenSession(agent)}>
            Responder en su sesión
          </button>
        ) : (
          <>
            <button type="button" className="tc-btn is-main" disabled={isAnswering} onClick={() => answer("allow")}>
              Permitir
            </button>
            {permission.canAlwaysAllow ? (
              <button type="button" className="tc-btn" disabled={isAnswering} onClick={() => answer("always")}>
                Siempre
              </button>
            ) : null}
            <button type="button" className="tc-btn is-ghost" disabled={isAnswering} onClick={() => answer("deny")}>
              Rechazar
            </button>
          </>
        )}
      </div>
    </div>
  );
};

interface TeamChatProps {
  room: TeamRoom | null;
  onOpenContext: () => void;
  team: TeamSnapshot;
  tab: TeamChatTab;
  sessionId: string;
  workspaceId: string;
  title: string;
  onTab: (tab: TeamChatTab) => void;
  onOpenSession: (agent: TeamAgent) => void;
}

// The chat beside the team office (mockup manual-20261022-oficina-chat, Variante 4): «Equipo» for handing out work,
// one chat per agent, and whatever waits for you pinned on top.
export const TeamChat = ({ room, onOpenContext, team, tab, sessionId, workspaceId, title, onTab, onOpenSession }: TeamChatProps) => {
  const waiting = team.agents.filter((agent) => agent.waitingFor || agent.state === "approval" || agent.state === "question").length;
  const agent = typeof tab === "number" ? team.agents.find((candidate) => candidate.number === tab) : undefined;
  useEffect(() => {
    if (typeof tab === "number" && !agent) onTab("team");
  }, [agent, onTab, tab]);
  return (
    <aside className="tc" aria-label={agent ? `Chat con ${agentName(agent)}` : "Chat del equipo"}>
      <div className="tc-tabs" role="tablist">
        <button type="button" className="tc-tab" role="tab" aria-selected={tab === "team"} onClick={() => onTab("team")}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="9" cy="8" r="3" />
            <circle cx="17" cy="9" r="2.4" />
            <path d="M3.5 19c.6-3 2.8-4.6 5.5-4.6s4.9 1.6 5.5 4.6M15 14.6c2.6-.3 4.8 1 5.5 4" />
          </svg>
          <span>Equipo</span>
          {waiting ? <span className="tc-nb">{waiting}</span> : null}
        </button>
        <span className="tc-tabs-sep" />
        {team.agents.map((candidate) => (
          <button key={candidate.number} type="button" className="tc-tab is-face" role="tab" aria-selected={tab === candidate.number} aria-label={agentName(candidate)} title={agentName(candidate)} onClick={() => onTab(candidate.number)}>
            <Face who={agentFace(candidate)} badge={badgeOf(candidate)} />
            {tab === candidate.number ? <span>{agentName(candidate)}</span> : null}
          </button>
        ))}
      </div>
      {room ? <TeamRoomCard room={room} team={team} sessionId={sessionId} workspaceId={workspaceId} onOpenContext={onOpenContext} /> : null}
      <PermissionPin team={team} onOpenSession={onOpenSession} />
      {agent ? <AgentChat key={agent.number} agent={agent} team={team} sessionId={sessionId} workspaceId={workspaceId} onOpenSession={onOpenSession} /> : <TeamChannel team={team} sessionId={sessionId} workspaceId={workspaceId} title={title} />}
    </aside>
  );
};
