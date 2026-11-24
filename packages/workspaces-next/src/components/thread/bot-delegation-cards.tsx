import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { stopRun } from "@/api/stop-run";
import { botImage, botsQuery } from "@/components/bots/bots-query";
import { useRunsStore } from "@/live/runs-store";
import { type BotDelegation, useBotDelegationsStore } from "./bot-delegations-store";
import { changedFiles, runProof, type RunStep, runSteps } from "./bot-run-steps";
import { renderMarkdown } from "./markdown/render-markdown";
import { useSessionTabsStore } from "./session-tabs-store";
import { answerPermission, sessionItemsQuery } from "./thread-queries";
import { useThreadStore } from "./thread-store";
import type { ThreadItem } from "./thread-types";
import { modelLabel } from "./utils/auto-choice-label";
import type { ChipIconKind } from "./utils/tool-labels";

// Los cuatro estados de un pedido; «Verificado» solo con una prueba que pasó después del último cambio.
const STAGES = ["Plan", "Corriendo", "Terminó", "Verificado"];
const NO_DELEGATIONS: BotDelegation[] = [];
const SUMMARY_CHARS = 220;
const TAB_TITLE_CHARS = 60;
// Sin corrida a la vista pasado este rato (se recargó la página), se da por terminada.
const RUN_ARRIVAL_MS = 15_000;
const TICK_MS = 1_000;
const LIVE_TICK_MS = 100;
// Mientras trabaja se ven los últimos pasos; terminado, todos quedan plegados.
const LIVE_STEPS = 4;
const SHOWN_FILES = 2;
const NO_ITEMS: ThreadItem[] = [];

type DelegationStatus = "running" | "approval" | "done" | "failed";

// «12 s», «2 min 10 s»: segundos enteros, para que la cifra no baile.
const formatSince = (milliseconds: number) => {
  const seconds = Math.max(0, Math.floor(milliseconds / 1_000));
  return seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min ${seconds % 60} s`;
};

// «1,9 s»: la duración de un paso, con un decimal.
const formatStep = (milliseconds: number) => `${(Math.max(0, milliseconds) / 1_000).toFixed(1).replace(".", ",")} s`;
// «0:05», «2:10»: el reloj del run.
const formatClock = (milliseconds: number) => {
  const seconds = Math.max(0, Math.floor(milliseconds / 1_000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

const useNow = (isTicking: boolean, everyMs = TICK_MS) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!isTicking) return;
    const timer = window.setInterval(() => setNow(Date.now()), everyMs);
    return () => window.clearInterval(timer);
  }, [isTicking, everyMs]);
  return now;
};

const STEP_ICONS: Record<ChipIconKind, ReactNode> = {
  read: <path d="M4 5h16M4 12h16M4 19h10" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6" />
      <path d="m20 20-4.5-4.5" />
    </>
  ),
  write: <path d="M12 20h9M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4Z" />,
  run: <path d="m5 7 5 5-5 5M12 19h7" />,
  // Consultar o guardar en la base de conocimiento.
  book: <path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2ZM22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7Z" />,
  // Herramientas sin ícono propio (MCP, skills): un bloque, para que no se confunda con un spinner.
  think: <rect x="5" y="5" width="14" height="14" rx="3" />,
};

const StepIcon = ({ kind }: { kind: ChipIconKind }) => (
  <svg className="bot-deleg-icon" viewBox="0 0 24 24" aria-hidden="true">
    {STEP_ICONS[kind]}
  </svg>
);

const CheckIcon = () => (
  <svg className="bot-deleg-icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d="m5 12 5 5 9-10" />
  </svg>
);

const StopIcon = () => (
  <svg className="bot-deleg-icon" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="6" y="6" width="12" height="12" rx="2" />
  </svg>
);

// Cuánto duró cada paso: hasta que empezó el siguiente o, el último, hasta ahora (o hasta que terminó el run).
const stepDuration = (steps: RunStep[], index: number, end: number) => {
  const start = steps[index]?.start;
  if (start == null) return "";
  const next = steps[index + 1]?.start;
  const until = next ?? end;
  return Number.isNaN(until) ? "" : formatStep(until - start);
};

const StepList = ({ steps, end, isLive, from = 0 }: { steps: RunStep[]; end: number; isLive: boolean; from?: number }) => (
  <ul className="bot-run-steps">
    {steps.slice(from).map((step, offset) => {
      const index = from + offset;
      const isCurrent = isLive && index === steps.length - 1;
      return (
        <li key={step.id} className="bot-run-step" data-current={isCurrent || undefined}>
          <StepIcon kind={step.icon} />
          <span className={isCurrent ? "bot-run-step-text is-live" : "bot-run-step-text"}>{isCurrent ? `${step.doing}…` : step.done}</span>
          <span className="bot-run-step-time">{stepDuration(steps, index, end)}</span>
        </li>
      );
    })}
  </ul>
);

// Barra en tramos, uno por paso: los hechos en lima, el actual con brillo.
const StepBar = ({ total, done, isGray }: { total: number; done: number; isGray?: boolean }) => (
  <div className="bot-run-bar" data-gray={isGray || undefined} aria-hidden="true">
    {Array.from({ length: Math.max(total, 1) }, (_, index) => (
      // biome-ignore lint/suspicious/noArrayIndexKey: tramos fijos por posición.
      <i key={index} data-state={index < done ? "on" : index === done ? "current" : undefined} />
    ))}
  </div>
);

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
  // Se lee también mientras trabaja: así aparecen los pasos que dio antes de que abrieras este chat.
  useQuery({ ...sessionItemsQuery(delegation.workspaceId, botSessionId ?? ""), enabled: Boolean(botSessionId) });
  const items = useThreadStore((state) => (botSessionId ? (state.itemsByKey[botSessionId] ?? NO_ITEMS) : NO_ITEMS));
  const answer = [...items].reverse().find((item) => item.kind === "text" && item.role === "assistant" && (item.at === undefined || item.at >= delegation.at));
  const output = answer?.kind === "text" && !isLive ? answer.text : "";
  const isWaitingRun = !run && !output && Date.now() - delegation.at < RUN_ARRIVAL_MS;
  const status = isLive || isWaitingRun ? "running" : run?.state === "error" ? "failed" : "done";
  const summary = output.replace(/\s+/g, " ").slice(0, SUMMARY_CHARS);

  const view: DelegationStatus = status === "running" && run?.state === "approval" ? "approval" : status;
  const isWorking = view === "running";
  const now = useNow(isWorking, LIVE_TICK_MS);
  // Los pasos sin hora del servidor toman la hora en que llegaron aquí.
  const seenAt = useRef(new Map<string, number>()).current;
  if (isLive) for (const item of items) if (item.kind === "tool" && !seenAt.has(item.id)) seenAt.set(item.id, Date.now());
  const steps = useMemo(() => runSteps(items, delegation.at, seenAt), [items, delegation.at, seenAt]);
  const files = useMemo(() => (isLive ? [] : changedFiles(items, delegation.at)), [items, delegation.at, isLive]);
  const proof = useMemo(() => (isLive ? null : runProof(items, delegation.at)), [items, delegation.at, isLive]);
  const permission = useRunsStore((state) => Object.values(state.permissions).find((candidate) => candidate.runId === delegation.runId));
  const pendingTool = [...steps].reverse().find((step) => step.isRunning);

  const bots = useQuery(botsQuery).data?.bots;
  const wanted = delegation.botId.trim().toLocaleLowerCase();
  const bot = bots?.find((candidate) => candidate.id === wanted || candidate.name.toLocaleLowerCase() === wanted);
  const botName = bot?.name ?? delegation.botId;
  const outputHtml = useMemo(() => (output ? renderMarkdown(output) : ""), [output]);
  const navigate = useNavigate();
  const openBotChat = () => {
    if (botSessionId) void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId: delegation.workspaceId, sessionId: botSessionId } });
    else void navigate({ to: "/w/$workspaceId", params: { workspaceId: delegation.workspaceId } });
  };

  const startedAt = run?.startedAt ?? delegation.at;
  const endedAt = isLive || isWaitingRun ? now : (run?.endedAt ?? steps.at(-1)?.start ?? startedAt);
  const isDone = view === "done" || view === "failed";
  // Tras recargar, un run viejo ya no está en memoria: sin su hora de cierre no se inventa una duración.
  const hasTime = !isDone || Boolean(run?.endedAt);
  const doneSteps = isDone ? steps.length : Math.max(steps.length - 1, 0);
  const model = run?.model ? modelLabel(run.model) : "";
  // Con cambios hace falta una prueba para decir «Verificado»; sin ella, el bot solo dice que terminó.
  const isVerified = view === "done" && Boolean(proof?.isOk);
  const doneWord = isVerified ? `Verificado ${proof?.label}` : proof ? `Terminó, pero ${proof.label}` : files.length ? "Dice que terminó" : "Listo";
  const stage = view === "running" && !steps.length ? 0 : isWorking || view === "approval" ? 1 : isVerified ? 3 : 2;
  const filesLabel = files.length === 1 ? "1 archivo cambiado" : `${files.length} archivos cambiados`;
  const headline =
    view === "approval"
      ? `Necesita tu permiso para usar ${permission?.toolName ?? "una herramienta"}`
      : view === "failed"
        ? "Se detuvo antes de terminar"
        : view === "done"
          ? [doneWord, hasTime ? `en ${formatSince(endedAt - startedAt)}` : "", files.length ? filesLabel : ""].filter(Boolean).join(" · ")
          : (pendingTool?.doing ?? run?.activity ?? "Pensando su respuesta");
  const openLink = (
    <button type="button" className="bot-deleg-link" onClick={openBotChat}>
      Ir a su chat
      <OpenIcon />
    </button>
  );

  return (
    <article className="bot-deleg bot-run" data-status={view} aria-label={`Pedido pasado a ${botName}: ${delegation.text}`} title={delegation.text} style={{ "--bot-deleg-color": bot?.color ?? "#262626" }}>
      <header className="bot-run-head">
        <span className="bot-deleg-mascot">
          {bot ? <img src={botImage(bot)} alt="" /> : null}
          {view === "approval" ? <span className="bot-run-badge" aria-hidden="true" /> : null}
        </span>
        <div className="bot-run-title">
          <p className="bot-run-who">
            {botName}
            {model ? ` · ${model}` : ""}
          </p>
          <p className="bot-run-now" role="status">
            {isWorking ? <span className="bot-deleg-spin" aria-hidden="true" /> : null}
            {view === "done" && (isVerified || (!files.length && !proof)) ? (
              <span className="bot-run-ok" aria-hidden="true">
                <CheckIcon />
              </span>
            ) : null}
            <span className="bot-run-now-text">{headline}</span>
          </p>
        </div>
        {hasTime ? <span className="bot-run-clock">{formatClock(endedAt - startedAt)}</span> : null}
      </header>

      {files.length || proof || !isDone ? (
        <ol className="bot-run-stages" aria-label="Estado del pedido">
          {STAGES.map((label, index) => (
            <li key={label} data-reached={index <= stage} aria-current={index === stage ? "step" : undefined} data-failed={index === 3 && proof && !proof.isOk ? "" : undefined}>
              {label}
            </li>
          ))}
        </ol>
      ) : null}

      <div className="bot-run-progress">
        {isDone ? null : (
          <p className="bot-run-meta">
            <span>
              <b>Paso {Math.max(steps.length, 1)}</b>
            </span>
            <span>{view === "approval" ? "Esperando tu respuesta" : `${doneSteps} ${doneSteps === 1 ? "hecho" : "hechos"}`}</span>
          </p>
        )}
        <StepBar total={isDone ? steps.length : steps.length + (steps.length ? 0 : 1)} done={doneSteps} isGray={view === "approval" || view === "failed"} />
      </div>

      {view === "running" && steps.length ? <StepList steps={steps} end={now} isLive from={Math.max(steps.length - LIVE_STEPS, 0)} /> : null}

      {view === "approval" && pendingTool ? (
        <div className="bot-run-ask">
          <p>{pendingTool.doing}:</p>
          <pre>{pendingTool.detail || pendingTool.doing}</pre>
        </div>
      ) : null}

      {isDone ? (
        <div className="bot-deleg-done bot-run-done">
          {summary ? <p className="bot-deleg-summary">{summary}</p> : <p className="bot-deleg-empty">{view === "failed" ? "Se detuvo sin dejar respuesta. Mira su chat para ver hasta dónde llegó." : "Respondió en su chat."}</p>}
          {files.length ? (
            <p className="bot-run-files">
              {files.slice(0, SHOWN_FILES).map((file) => (
                <span key={file.path}>
                  {file.path}
                  {file.add ? <b className="is-add"> +{file.add}</b> : null}
                  {file.del ? <b className="is-del"> −{file.del}</b> : null}
                </span>
              ))}
              {files.length > SHOWN_FILES ? <span>+{files.length - SHOWN_FILES} archivos</span> : null}
            </p>
          ) : null}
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
      ) : null}

      {isDone && steps.length ? (
        <details className="bot-deleg-answer bot-run-more">
          <summary>
            <ChevronIcon />
            <span className="bot-deleg-lbl-open">Ver {steps.length === 1 ? "el paso" : `los ${steps.length} pasos`}</span>
            <span className="bot-deleg-lbl-close">Ocultar pasos</span>
          </summary>
          <StepList steps={steps} end={hasTime ? endedAt : Number.NaN} isLive={false} />
        </details>
      ) : null}

      <footer className="bot-run-foot">
        {view === "approval" && permission ? (
          <>
            <button type="button" className="bot-run-btn is-go" onClick={() => void answerPermission(permission.id, { choice: "allow" })}>
              <CheckIcon />
              Aprobar
            </button>
            <button type="button" className="bot-run-btn" onClick={() => void answerPermission(permission.id, { choice: "deny" })}>
              Rechazar
            </button>
          </>
        ) : null}
        {isWorking && run ? (
          <button type="button" className="bot-run-btn is-quiet" onClick={() => void stopRun(run.runId)}>
            <StopIcon />
            Detener
          </button>
        ) : null}
        <span className="bot-run-spacer" />
        {openLink}
      </footer>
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
