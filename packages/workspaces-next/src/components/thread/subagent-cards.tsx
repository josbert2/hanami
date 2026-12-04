import { useQuery } from "@tanstack/react-query";
import { memo, useMemo } from "react";
import { botImage, botsQuery } from "@/components/bots/bots-query";
import { AgentAvatarCanvas } from "./agent-avatar-canvas";
import { renderMarkdown } from "./markdown/render-markdown";
import { TASK_AGENT_AVATAR_PX, TASK_DETAIL_DELAY_BASE_MS, TASK_DETAIL_DELAY_STEP_MS, TASK_STAGGER_MS } from "./thread-constants";
import { TaskCheckIcon, TaskChevron, TaskXIcon } from "./thread-icons";
import type { TaskRowStatus } from "./thread-types";
import { useThreadUiStore } from "./thread-ui-store";
import { useEnterClass } from "./use-enter-class";
import type { SubagentCardData } from "./utils/subagent-card";

const PILLS: Record<TaskRowStatus, { label: string }> = {
  pending: { label: "En cola" },
  running: { label: "Trabajando" },
  done: { label: "Completada" },
  failed: { label: "Falló" },
};

const stepsLabel = (count: number) => (count ? `${count} paso${count === 1 ? "" : "s"}` : "Sin herramientas");

// A subagent in the thread (mockup manual-20261204-2000-subagente-variantes, variante 2 «Lo que hace, primero»): who and
// the task small on top, what it is doing now as the headline with the two steps before under it, and the status in the
// foot. Done, the task is the headline with the result in two lines; open, the last steps and the full answer.
const SubagentCard = memo(({ card, index }: { card: SubagentCardData; index: number }) => {
  const { enterClass, onAnimationEnd } = useEnterClass(`subagent-${card.key}`);
  const isOpen = useThreadUiStore((state) => state.openTaskRows[card.key] ?? false);
  const setToggle = useThreadUiStore((state) => state.setToggle);
  const isRunning = card.status === "running" || card.status === "pending";
  const canOpen = card.steps.length > 0 || Boolean(card.output);
  const pill = PILLS[card.status];
  const bots = useQuery({ ...botsQuery, enabled: card.bot !== undefined }).data?.bots;
  const wanted = card.bot?.trim().toLocaleLowerCase();
  const bot = wanted ? bots?.find((candidate) => candidate.id === wanted || candidate.name.toLocaleLowerCase() === wanted) : undefined;
  // Corriendo, el último paso es el que está en curso; los dos de antes quedan debajo, el más reciente arriba.
  const current = isRunning && card.bot === undefined ? card.steps.at(-1) : undefined;
  const previous = isRunning && card.bot === undefined ? card.steps.slice(-3, -1).reverse() : [];
  const outputHtml = useMemo(() => (isOpen && card.output ? renderMarkdown(card.output) : ""), [isOpen, card.output]);
  return (
    <div className={`subagent-card${enterClass}`} onAnimationEnd={onAnimationEnd} data-open={isOpen} data-status={card.status} style={{ "--stagger": `${index * TASK_STAGGER_MS}ms` }}>
      <div className="subagent-top">
        <span className="subagent-avatar">
          {bot ? (
            <img className={`subagent-bot${isRunning ? " is-working" : ""}`} src={botImage(bot)} alt="" style={{ background: bot.color ?? "#262626" }} />
          ) : card.agent ? <AgentAvatarCanvas avatar={card.agent.avatar ?? {}} sizePx={TASK_AGENT_AVATAR_PX} hasInlineSize={false} className={`task-agent${isRunning ? " is-working" : ""}`} title={card.agent.name} /> : <span className="subagent-avatar-blank" />}
        </span>
        <div className="subagent-head">
          <div className="subagent-who">
            <b>{bot?.name ?? card.name}</b>
            {isRunning ? (
              <>
                <span className="subagent-sep">·</span>
                <span className="subagent-task">{card.task}</span>
              </>
            ) : null}
          </div>
          {/* Lo que hace ahora es el titular; cambia con una transición cada vez que pasa a otro paso. */}
          {isRunning ? (
            <div className="subagent-hero" aria-live="polite">
              <span key={card.stepCount} className="subagent-hero-text">{current?.label ?? card.current}</span>
              {current?.meta ? <span key={`m${card.stepCount}`} className="subagent-hero-meta">{current.meta}</span> : null}
            </div>
          ) : (
            <div className="subagent-hero">
              <span className="subagent-hero-text">{card.task}</span>
            </div>
          )}
        </div>
      </div>
      {isRunning && previous.length ? (
        <div className="subagent-trail">
          {previous.map((step, stepIndex) => (
            <div key={`${card.stepCount}-${stepIndex}`} className={`subagent-trail-row${step.isFailed ? " is-failed" : ""}${stepIndex ? " is-old" : ""}`}>
              {step.isFailed ? <TaskXIcon /> : <TaskCheckIcon />}
              <span>{[step.label, step.meta].filter(Boolean).join(" ")}</span>
            </div>
          ))}
        </div>
      ) : !isRunning && card.summary && !isOpen ? (
        <div className="subagent-summary">{card.summary}</div>
      ) : null}
      {canOpen ? (
        <div className="subagent-detail">
          <div className="subagent-detail-clip">
            <div className="subagent-steps">
              {card.steps.map((step, stepIndex) => (
                <div key={stepIndex} className={step.isFailed ? "subagent-step is-failed" : "subagent-step"} style={{ "--delay": `${TASK_DETAIL_DELAY_BASE_MS + stepIndex * TASK_DETAIL_DELAY_STEP_MS}ms` }}>
                  <span className="subagent-step-icon">{step.isFailed ? <TaskXIcon /> : <TaskCheckIcon />}</span>
                  <span className="subagent-step-label">{step.label}</span>
                  {step.meta ? <span className="subagent-step-meta">{step.meta}</span> : null}
                </div>
              ))}
              {outputHtml ? <div className="subagent-output message-assistant" dangerouslySetInnerHTML={{ __html: outputHtml }} /> : null}
            </div>
          </div>
        </div>
      ) : null}
      <div className="subagent-foot">
        <span className="subagent-meta">
          <span className={`subagent-state is-${card.status}`}>{pill.label}</span>
          <span className="subagent-sep">·</span>
          {card.bot !== undefined ? (isRunning ? "Turno en la sala" : (card.foot ?? "Turno en la sala")) : isRunning ? `paso ${Math.max(card.stepCount, 1)}` : stepsLabel(card.stepCount)}
        </span>
        {canOpen && !isRunning ? (
          <button type="button" className={isOpen ? "subagent-toggle is-on" : "subagent-toggle"} aria-expanded={isOpen} onClick={() => setToggle("openTaskRows", card.key, !isOpen)}>
            {isOpen ? "Ocultar" : card.steps.length ? "Ver pasos" : "Ver respuesta"}
            <TaskChevron />
          </button>
        ) : null}
      </div>
    </div>
  );
});

export const SubagentCards = ({ cards }: { cards: SubagentCardData[] }) =>
  cards.length ? (
    <div className="subagent-cards">
      {cards.map((card, index) => (
        <SubagentCard key={card.key} card={card} index={index} />
      ))}
    </div>
  ) : null;
