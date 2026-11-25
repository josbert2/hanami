import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type CSSProperties, useMemo, useRef, useState } from "react";
import { apiRequest } from "@/api/client";
import { CLOSE_X_PATHS } from "@/components/icons/close-x";
import type { ThreadItem } from "../thread-types";
import { itemHtml } from "./checklist";

// The chat's Tareas list, apart from its own checklists: the tasks Claude made in tareas.josbert.dev with the Tareas
// MCP (crear_tarea), with their state there. Checking one here checks it there; what changes there shows up here
// within half a minute. No switch: it shows as soon as the chat has a task in Tareas.

interface TareasStatus {
  id: string;
  name: string;
  color: string | null;
  done: boolean;
}

interface TareasTask {
  id: string;
  name: string;
  statusId: string;
  statuses: TareasStatus[];
  status: string | null;
  done: boolean;
  running: boolean;
  project: string | null;
  url: string;
}

const CREATE_TOOL = "mcp__tareas__crear_tarea";
const TASK_ID = /\[([\w-]{4,40})\]/;
const POLL_MS = 30_000;

/** The ids of the tasks Claude made in Tareas during this chat, in order. */
export const tareasTaskIds = (items: ThreadItem[]) => {
  const ids: string[] = [];
  for (const item of items) {
    if (item.kind !== "tool" || item.name !== CREATE_TOOL || !item.output) continue;
    const id = TASK_ID.exec(item.output)?.[1];
    if (id && !ids.includes(id)) ids.push(id);
  }
  return ids;
};

export const TareasLogo = ({ size = 14 }: { size?: number }) => (
  <svg className="tareas-logo" viewBox="122 122 780 780" width={size} height={size} aria-hidden="true">
    <g transform="rotate(-7 512 512)">
      <rect x="172" y="172" width="680" height="680" rx="190" fill="#4237C6" />
      <path d="M318 548 L462 676 L712 420" fill="none" stroke="#FDDA34" strokeWidth="150" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  </svg>
);

const ChevronIcon = () => (
  <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
    <path d="m6 15 6-6 6 6" />
  </svg>
);

const OpenIcon = () => (
  <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
    <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
  </svg>
);

const CheckIcon = () => (
  <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
    <path d="M5 12.5 10 17.5 19 7.5" />
  </svg>
);

// The task's status as in Tareas (its color and name); a click opens its list's statuses to move it.
const StatusPicker = ({ task, onPick }: { task: TareasTask; onPick: (statusId: string) => void }) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = `tareas-status-${task.id}`;
  const current = task.statuses.find((status) => status.id === task.statusId);
  return (
    <>
      <button type="button" className="tareas-status" popoverTarget={menuId} style={{ anchorName: `--${menuId}` } as CSSProperties} title="Cambiar el estado en Tareas">
        <i style={{ background: current?.color ?? undefined }} />
        {current?.name ?? task.status ?? "Sin estado"}
      </button>
      <div ref={menuRef} id={menuId} popover="auto" className="tareas-status-menu" role="menu" aria-label="Estado" style={{ positionAnchor: `--${menuId}` } as CSSProperties}>
        {task.statuses.map((status) => (
          <button
            key={status.id}
            type="button"
            role="menuitemradio"
            aria-checked={status.id === task.statusId}
            onClick={() => {
              menuRef.current?.hidePopover();
              if (status.id !== task.statusId) onPick(status.id);
            }}
          >
            <i style={{ background: status.color ?? undefined }} />
            <span>{status.name}</span>
            {status.id === task.statusId ? <CheckIcon /> : null}
          </button>
        ))}
      </div>
    </>
  );
};

const statusOf = (task: TareasTask) => (task.done ? "done" : task.running ? "running" : "pending");

export const TareasDock = ({ items }: { items: ThreadItem[] }) => {
  const ids = useMemo(() => tareasTaskIds(items), [items]);
  const key = ids.join(",");
  const queryClient = useQueryClient();
  const queryKey = ["tareas", "tasks", key];
  const tasks = useQuery({
    queryKey,
    queryFn: ({ signal }) => apiRequest<{ tasks: TareasTask[] }>(`/tareas/tasks?ids=${encodeURIComponent(key)}`, { signal }),
    enabled: ids.length > 0,
    refetchInterval: POLL_MS,
    refetchOnWindowFocus: true,
  });
  // checking moves it to its list's done status, unchecking to the first one; the picker to any of them
  const move = useMutation({
    mutationFn: ({ id, statusId }: { id: string; statusId: string }) => apiRequest(`/tareas/tasks/${encodeURIComponent(id)}`, { method: "PATCH", body: { statusId } }),
    onMutate: ({ id, statusId }) =>
      queryClient.setQueryData<{ tasks: TareasTask[] }>(queryKey, (current) => current && {
        tasks: current.tasks.map((task) => {
          if (task.id !== id) return task;
          const status = task.statuses.find((candidate) => candidate.id === statusId);
          return { ...task, statusId, status: status?.name ?? task.status, done: Boolean(status?.done), running: Boolean(status && !status.done && status.id !== task.statuses[0]?.id) };
        }),
      }),
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });
  const check = (task: TareasTask, done: boolean) => {
    const status = done ? task.statuses.find((candidate) => candidate.done) : task.statuses[0];
    if (status) move.mutate({ id: task.id, statusId: status.id });
  };
  const [isOpen, setIsOpen] = useState(false);
  const [hiddenKey, setHiddenKey] = useState<string | null>(null);
  const list = tasks.data?.tasks ?? [];
  if (!list.length || hiddenKey === key) return null;
  const done = list.filter((task) => task.done).length;
  const next = list.find((task) => task.running) ?? list.find((task) => !task.done);
  const project = list[0]?.project;
  // the project's list in Tareas: a task's link without the task
  const projectUrl = list[0]?.url.replace(/\?t=[^&]*$/, "");
  const isComplete = done === list.length;
  return (
    <div className="cl-dock" data-kind="tareas" data-open={isOpen || undefined} data-complete={isComplete || undefined}>
      <div className="cl-dock-bar">
        <button type="button" className="cl-dock-toggle" aria-expanded={isOpen} title={isOpen ? "Ocultar las tareas" : "Ver las tareas de Tareas"} onClick={() => setIsOpen(!isOpen)}>
          <TareasLogo />
          <span className="cl-dock-title">Tareas{project ? <span className="cl-dock-project"> · {project}</span> : null}</span>
          <span className="cl-dock-segs" aria-hidden="true">
            {list.map((task) => (
              <i key={task.id} data-status={statusOf(task)} />
            ))}
          </span>
          <span className="cl-count">
            {done}/{list.length}
          </span>
          {isOpen ? (
            <span className="cl-dock-spacer" />
          ) : isComplete ? (
            <span className="cl-next is-done">Todo listo</span>
          ) : next ? (
            <span className="cl-next">
              <b>{next.running ? "En curso" : "Siguiente"}</b>
              <span dangerouslySetInnerHTML={{ __html: itemHtml(next.name) }} />
            </span>
          ) : null}
        </button>
        <span className="cl-dock-synced" data-error={tasks.isError || undefined} title={tasks.isError ? "No se pudo leer Tareas" : "Sincronizada con tareas.josbert.dev"}>
          {tasks.isError ? "Sin conexión" : "Sincronizada"}
        </span>
        {projectUrl ? (
          <a className="cl-dock-action cl-dock-link" href={projectUrl} target="_blank" rel="noreferrer" title={`Abrir ${project ?? "el proyecto"} en tareas.josbert.dev`}>
            Abrir en Tareas
            <OpenIcon />
          </a>
        ) : null}
        <button type="button" className="cl-dock-action is-icon cl-dock-chevron" aria-label={isOpen ? "Ocultar las tareas" : "Ver las tareas"} aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
          <ChevronIcon />
        </button>
        <button type="button" className="cl-dock-action is-icon" aria-label="Ocultar la barra de Tareas" title="Ocultar (vuelve cuando Claude cree otra tarea)" onClick={() => setHiddenKey(key)}>
          <svg fill="none" viewBox="0 0 14 14" width="12" height="12" aria-hidden="true">
            {CLOSE_X_PATHS}
          </svg>
        </button>
      </div>
      {isOpen ? (
        <div className="cl-dock-list">
          <div className="cl-dock-scroll">
            {list.map((task) => (
              <div key={task.id} className="cl-dock-item" data-status={statusOf(task)}>
                <label className="cl-dock-item-check">
                  <input type="checkbox" className="cl-box" checked={task.done} onChange={(event) => check(task, event.target.checked)} />
                  <span className="cl-dock-item-text" dangerouslySetInnerHTML={{ __html: itemHtml(task.name) }} />
                </label>
                <StatusPicker task={task} onPick={(statusId) => move.mutate({ id: task.id, statusId })} />
                <a className="cl-send" href={task.url} target="_blank" rel="noreferrer" title="Abrir en Tareas" aria-label={`Abrir «${task.name}» en Tareas`}>
                  <OpenIcon />
                </a>
              </div>
            ))}
          </div>
          <div className="cl-dock-more">
            {done} {done === 1 ? "hecha" : "hechas"} · {list.length - done} por hacer · en tareas.josbert.dev
          </div>
        </div>
      ) : null}
    </div>
  );
};
