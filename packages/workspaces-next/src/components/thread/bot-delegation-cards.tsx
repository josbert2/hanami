import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { botImage, botsQuery } from "@/components/bots/bots-query";
import { useRunsStore } from "@/live/runs-store";
import { type BotDelegation, useBotDelegationsStore } from "./bot-delegations-store";
import { renderMarkdown } from "./markdown/render-markdown";
import { useSessionTabsStore } from "./session-tabs-store";
import { sessionItemsQuery } from "./thread-queries";

const NO_DELEGATIONS: BotDelegation[] = [];
const SUMMARY_CHARS = 220;
const TAB_TITLE_CHARS = 60;
// Sin corrida a la vista pasado este rato (se recargó la página), se da por terminada.
const RUN_ARRIVAL_MS = 15_000;
const TICK_MS = 1_000;

type DelegationStatus = "running" | "approval" | "done" | "failed";

const TITLE_VERB: Record<DelegationStatus, string> = {
  running: "está trabajando en",
  approval: "te necesita en",
  done: "respondió a",
  failed: "no pudo con",
};

// «12 s», «2 min 10 s»: segundos enteros, para que la cifra no baile.
const formatSince = (milliseconds: number) => {
  const seconds = Math.max(0, Math.floor(milliseconds / 1_000));
  return seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min ${seconds % 60} s`;
};

const useNow = (isTicking: boolean) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!isTicking) return;
    const timer = window.setInterval(() => setNow(Date.now()), TICK_MS);
    return () => window.clearInterval(timer);
  }, [isTicking]);
  return now;
};

const OpenIcon = () => (
  <svg className="bot-deleg-icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M7 17 17 7" />
    <path d="M8 7h9v9" />
  </svg>
);

const ChevronIcon = () => (
  <svg className="bot-deleg-icon bot-deleg-chev" viewBox="0 0 24 24" aria-hidden="true">
    <path d="m6 9 6 6 6-6" />
  </svg>
);

// El bot trabaja en su propio chat: un evento del hilo que se lee como frase (mockup tarjeta-bot-variantes, variante 2).
// Sigue su corrida y, cuando termina, muestra su última respuesta.
const DelegationCard = ({ delegation }: { delegation: BotDelegation }) => {
  const run = useRunsStore((state) => state.runs[delegation.runId] ?? state.finishedRuns[delegation.runId]);
  const isLive = run?.state === "working" || run?.state === "approval";
  const botSessionId = run?.sessionId ?? delegation.botSessionId ?? null;
  useEffect(() => {
    if (!botSessionId || botSessionId === delegation.botSessionId) return;
    useBotDelegationsStore.getState().setBotSession(delegation.key, botSessionId);
    // Cada tarea que le pasas llega como una pestaña nueva del bot, con lo que le pediste de título.
    useSessionTabsStore.getState().rememberTab({ workspaceId: delegation.workspaceId, sessionId: botSessionId, title: delegation.text.slice(0, TAB_TITLE_CHARS) });
  }, [botSessionId, delegation.botSessionId, delegation.key, delegation.workspaceId, delegation.text]);
  const items = useQuery({ ...sessionItemsQuery(delegation.workspaceId, botSessionId ?? ""), enabled: Boolean(botSessionId) && !isLive }).data;
  const answer = [...(items ?? [])].reverse().find((item) => item.kind === "text" && item.role === "assistant");
  const output = answer?.kind === "text" ? answer.text : "";
  const isWaitingRun = !run && !output && Date.now() - delegation.at < RUN_ARRIVAL_MS;
  const status = isLive || isWaitingRun ? "running" : run?.state === "error" ? "failed" : "done";
  const current = run?.state === "approval" ? "Te necesita en su chat" : run?.activity || "Pensando su respuesta";
  const summary = output.replace(/\s+/g, " ").slice(0, SUMMARY_CHARS);

  const view: DelegationStatus = status === "running" && run?.state === "approval" ? "approval" : status;
  const isWorking = view === "running";
  const now = useNow(isWorking);
  const bots = useQuery(botsQuery).data?.bots;
  const wanted = delegation.botId.trim().toLocaleLowerCase();
  const bot = bots?.find((candidate) => candidate.id === wanted || candidate.name.toLocaleLowerCase() === wanted);
  const botName = bot?.name ?? delegation.botId;
  const outputHtml = useMemo(() => (output && !isLive ? renderMarkdown(output) : ""), [output, isLive]);
  const navigate = useNavigate();
  const openBotChat = () => {
    if (botSessionId) void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId: delegation.workspaceId, sessionId: botSessionId } });
    else void navigate({ to: "/w/$workspaceId", params: { workspaceId: delegation.workspaceId } });
  };

  return (
    <article className="bot-deleg" data-status={view} aria-label={`Pedido pasado a ${botName}`} style={{ "--bot-deleg-color": bot?.color ?? "#262626" }}>
      <span className="bot-deleg-mascot">{bot ? <img src={botImage(bot)} alt="" /> : null}</span>
      <p className="bot-deleg-title">
        {botName} {TITLE_VERB[view]} <q>{delegation.text}</q>
      </p>
      <button type="button" className="bot-deleg-link" onClick={openBotChat}>
        Ir a su chat
        <OpenIcon />
      </button>
      {view === "running" || view === "approval" ? (
        <p className="bot-deleg-sub" role="status">
          {isWorking ? <span className="bot-deleg-spin" aria-hidden="true" /> : <span className="bot-deleg-dot-warn" aria-hidden="true" />}
          <span className={isWorking && run?.state !== "approval" ? "bot-deleg-activity shimmer" : "bot-deleg-activity"}>{current}</span>
          {isWorking ? (
            <>
              <span className="bot-deleg-sep" aria-hidden="true">
                ·
              </span>
              <span className="bot-deleg-time">{formatSince(now - delegation.at)}</span>
            </>
          ) : null}
        </p>
      ) : (
        <div className="bot-deleg-done">
          {summary ? <p className="bot-deleg-summary">{summary}</p> : <p className="bot-deleg-empty">{view === "failed" ? "Se detuvo sin dejar respuesta. Mira su chat para ver hasta dónde llegó." : "Respondió en su chat."}</p>}
          {outputHtml ? (
            <details className="bot-deleg-answer">
              <summary>
                <ChevronIcon />
                <span className="bot-deleg-lbl-open">Ver respuesta</span>
                <span className="bot-deleg-lbl-close">Ocultar respuesta</span>
              </summary>
              <div className="bot-deleg-answer-body message-assistant" dangerouslySetInnerHTML={{ __html: outputHtml }} />
            </details>
          ) : null}
        </div>
      )}
    </article>
  );
};

// Cada tarea queda en el hilo donde la pediste: después del último turno que empezó antes, no pegada al final.
export const useDelegationsAfterTurn = (sessionId: string | null, turnStarts: (number | undefined)[]) => {
  const delegations = useBotDelegationsStore((state) => (sessionId ? (state.bySession[sessionId] ?? NO_DELEGATIONS) : NO_DELEGATIONS));
  return (turnIndex: number): ReactNode[] =>
    delegations
      .filter((delegation) => {
        const before = turnStarts.findLastIndex((start) => start !== undefined && start <= delegation.at);
        return turnIndex === -1 ? before === -1 : before === turnIndex;
      })
      .map((delegation) => <DelegationCard key={delegation.key} delegation={delegation} />);
};
