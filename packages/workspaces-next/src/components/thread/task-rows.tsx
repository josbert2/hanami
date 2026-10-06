import { memo } from "react";
import { AgentAvatarCanvas } from "./agent-avatar-canvas";
import { TASK_AGENT_AVATAR_PX, TASK_DETAIL_DELAY_BASE_MS, TASK_DETAIL_DELAY_STEP_MS, TASK_RING_ARC_SHARE, TASK_RING_SIZE_PX, TASK_STAGGER_MS } from "./thread-constants";
import { TaskCheckIcon, TaskChevron, TaskXIcon } from "./thread-icons";
import type { TaskRowData, TaskRowStatus } from "./thread-types";
import { useThreadUiStore } from "./thread-ui-store";
import { useEnterClass } from "./use-enter-class";

const RING_CIRCUMFERENCE = 2 * Math.PI * ((TASK_RING_SIZE_PX - 2) / 2);

const TaskBadge = ({ status, step }: { status: TaskRowStatus; step: number }) => {
  if (status === "done")
    return (
      <span className="task-badge is-done">
        <TaskCheckIcon />
      </span>
    );
  if (status === "failed")
    return (
      <span className="task-badge is-failed">
        <TaskXIcon />
      </span>
    );
  const isActive = status === "running";
  return (
    <span className={`task-ring${isActive ? " is-active" : ""}`}>
      <svg width={TASK_RING_SIZE_PX} height={TASK_RING_SIZE_PX}>
        <circle className="track" cx="12" cy="12" r="11" />
        {isActive ? <circle className="arc" cx="12" cy="12" r="11" strokeDasharray={`${RING_CIRCUMFERENCE * TASK_RING_ARC_SHARE} ${RING_CIRCUMFERENCE * (1 - TASK_RING_ARC_SHARE)}`} /> : null}
      </svg>
      <span>{step}</span>
    </span>
  );
};

const TASK_PILLS: Partial<Record<TaskRowStatus, { className: string; label: string }>> = {
  done: { className: "task-pill is-done", label: "Completada" },
  failed: { className: "task-pill is-failed", label: "Falló" },
};

// Each row is a capsule: a numbered ring (spinning while it runs), a check or X badge when it ends, a status pill and
// a chevron that drops down the row's details.
const TaskRow = memo(({ row, index }: { row: TaskRowData; index: number }) => {
  const { enterClass, onAnimationEnd } = useEnterClass(`task-${row.key}`);
  const isOpen = useThreadUiStore((state) => state.openTaskRows[row.key] ?? false);
  const setToggle = useThreadUiStore((state) => state.setToggle);
  const hasDetails = row.details.length > 0;
  const pill = TASK_PILLS[row.status];
  return (
    <div className={`task-row${enterClass}`} onAnimationEnd={onAnimationEnd} data-task={row.key} data-open={isOpen} style={{ "--stagger": `${index * TASK_STAGGER_MS}ms` }}>
      <button
        type="button"
        className="task-head"
        data-task-toggle={hasDetails ? row.key : undefined}
        aria-expanded={hasDetails ? isOpen : undefined}
        disabled={!hasDetails}
        onClick={() => setToggle("openTaskRows", row.key, !isOpen)}
      >
        <span className="task-icon">
          {row.agent ? (
            <AgentAvatarCanvas avatar={row.agent.avatar ?? {}} sizePx={TASK_AGENT_AVATAR_PX} hasInlineSize={false} className={`task-agent${row.status === "running" ? " is-working" : ""}`} title={row.agent.name} />
          ) : (
            <TaskBadge status={row.status} step={row.step} />
          )}
        </span>
        <span className="task-label">{row.label}</span>
        {row.amount ? <span className="task-amount">{row.amount}</span> : null}
        {pill ? <span className={pill.className}>{pill.label}</span> : null}
        {hasDetails ? <TaskChevron /> : null}
      </button>
      {hasDetails ? (
        <div className="task-detail">
          <div className="task-detail-clip">
            <div className="task-detail-grid">
              <span className="task-detail-line" />
              <div className="task-detail-list">
                {row.details.map((detail, detailIndex) => (
                  <div key={detailIndex} className="task-detail-item" style={{ "--delay": `${TASK_DETAIL_DELAY_BASE_MS + detailIndex * TASK_DETAIL_DELAY_STEP_MS}ms` }}>
                    <span>{detail.label}</span>
                    {detail.meta ? <span className="mono">{detail.meta}</span> : null}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
});

export const TaskRows = ({ rows }: { rows: TaskRowData[] }) =>
  rows.length ? (
    <div className="task-rows">
      {rows.map((row, index) => (
        <TaskRow key={row.key} row={row} index={index} />
      ))}
    </div>
  ) : null;
