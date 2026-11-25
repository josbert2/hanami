import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { apiRequest } from "@/api/client";
import { CLOSE_X_PATHS } from "@/components/icons/close-x";
import { CopyButton, itemHtml, NextLine, ProgressBar, SendGlyph, taskPrompt } from "./checklist";
import type { ChecklistItemView, ChecklistView, SessionChecklists } from "./checklist-model";
import { useChecklistDoc, useChecklistStore } from "./checklist-store";
import { useIsTaskSent, useSentTaskStore } from "./sent-task-store";
import { linkToTareas, useTareasSync } from "./tareas-sync";
import { useCurrentWorkspaceId } from "@/hooks/use-current-workspace";

// Past this many items the per-task segments get too thin to read: the plain bar takes over.
const MAX_SEGMENTS = 12;

const ListIcon = () => (
  <svg className="cl-dock-icon" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
    <path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18h2" />
  </svg>
);

const ChevronIcon = () => (
  <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
    <path d="m6 15 6-6 6 6" />
  </svg>
);

const TareasMark = () => (
  <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
    <path d="M4 12.5 9 17.5 20 6.5" />
  </svg>
);

// «Tareas» in the bar: links the list to a task in the workspace's project, then shows how the sync is going.
const TareasBadge = ({ list, sessionId }: { list: ChecklistView; sessionId: string }) => {
  const workspaceId = useCurrentWorkspaceId();
  const connection = useQuery({ queryKey: ["tareas"], queryFn: ({ signal }) => apiRequest<{ connected: boolean }>("/tareas", { signal }), staleTime: 5 * 60_000 });
  const { link, state } = useTareasSync(list, sessionId, workspaceId ?? null);
  if (!workspaceId || !connection.data?.connected) return null;
  if (!link) {
    return (
      <button type="button" className="cl-dock-action cl-dock-tareas" title="Llevar esta lista a Tareas y mantenerla sincronizada" onClick={() => linkToTareas(list, sessionId, workspaceId)}>
        Tareas
      </button>
    );
  }
  const status = state.status === "error" ? "error" : state.status === "syncing" || !link.url ? "syncing" : "ok";
  const title =
    state.status === "error" ? `No se pudo sincronizar: ${state.error}` : status === "syncing" ? "Sincronizando con Tareas…" : `Sincronizada con Tareas${link.project ? ` (${link.project})` : ""}. Abrir la tarea`;
  return (
    <a className="cl-dock-tareas-badge" data-status={status} href={link.url ?? undefined} target="_blank" rel="noreferrer" title={title} aria-label={title}>
      {status === "ok" ? <TareasMark /> : <i aria-hidden="true" />}
      Tareas
    </a>
  );
};

const itemsOf = (list: ChecklistView) => list.phases.flatMap((phase) => phase.items);

const Segments = ({ items }: { items: ChecklistItemView[] }) => (
  <span className="cl-dock-segs" aria-hidden="true">
    {items.map((item) => (
      <i key={item.key} data-status={item.status} />
    ))}
  </span>
);

const UpcomingItem = ({ item, listId, sessionId, onCheck }: { item: ChecklistItemView; listId: string; sessionId: string; onCheck: (key: string) => void }) => {
  const toggle = useChecklistStore((state) => state.toggle);
  const isDone = item.status === "done";
  const isSent = useIsTaskSent(sessionId, listId, item.key) && !isDone;
  return (
    <label className="cl-dock-item" data-status={isSent ? "running" : item.status}>
      <input type="checkbox" className="cl-box" checked={isDone} onChange={(event) => {
          onCheck(item.key);
          toggle(sessionId, listId, item.key, item.text, event.target.checked, item.claudeStatus === "done");
        }}
      />
      <span className="cl-dock-item-text" dangerouslySetInnerHTML={{ __html: itemHtml(item.text) }} />
      {isSent ? <span className="cl-dock-item-tag shimmer">Procesando</span> : item.status === "running" ? <span className="cl-dock-item-tag">En curso</span> : null}
      <CopyButton item={item} />
      {isDone || isSent ? null : (
        <button
          type="button"
          className="cl-send"
          title="Enviar esta tarea a Claude"
          aria-label="Enviar esta tarea a Claude"
          onClick={(event) => {
            event.preventDefault();
            useSentTaskStore.getState().send({ sessionId, listId, key: item.key, text: item.text }, taskPrompt(item.text));
          }}
        >
          <SendGlyph />
        </button>
      )}
    </label>
  );
};

interface ChecklistDockProps {
  checklists: SessionChecklists;
  sessionId: string | null;
}

// The session's active plan over the composer (mockup manual-20261116-1600-barra-lista-tareas, variante 2): one line
// with a segment per task and what's next; the chevron drops what's left to do, scrollable and checkable right there. With the panel
// pinned it's redundant and steps aside. Hiding it lasts until Claude gives another list.
export const ChecklistDock = ({ checklists, sessionId }: ChecklistDockProps) => {
  const doc = useChecklistDoc(sessionId);
  const isPanelOpen = useChecklistStore((state) => state.openSessionId === sessionId);
  const [isOpen, setOpenState] = useState(false);
  const [checkedHere, setCheckedHere] = useState<string[]>([]);
  const setIsOpen = (next: boolean) => {
    setOpenState(next);
    setCheckedHere([]);
  };
  const { hide, openPanel, closePanel } = useChecklistStore.getState();
  const list = checklists.activeId ? checklists.lists[checklists.activeId] : undefined;
  if (!list || !sessionId || doc.isPinned || doc.hidden.includes(list.id)) return null;
  const items = itemsOf(list);
  const isComplete = list.total > 0 && list.done === list.total;
  // While open, what was just checked here stays in place (struck through) instead of jumping out from under the cursor.
  const upcoming = items.filter((item) => item.status !== "done" || checkedHere.includes(item.key)).toSorted((a, b) => Number(b.status === "running") - Number(a.status === "running"));
  const canOpen = items.length > 0 && !isComplete;
  return (
    <div className="cl-dock" data-open={(isOpen && canOpen) || undefined} data-complete={isComplete || undefined}>
      <div className="cl-dock-bar">
        <button type="button" className="cl-dock-toggle" aria-expanded={canOpen ? isOpen : undefined} title={canOpen ? (isOpen ? "Ocultar las próximas" : "Ver las próximas") : "Abrir el panel del plan"} onClick={() => (canOpen ? setIsOpen(!isOpen) : openPanel(sessionId, list.id))}>
          <ListIcon />
          <span className="cl-dock-title">{list.title}</span>
          {items.length <= MAX_SEGMENTS ? <Segments items={items} /> : <ProgressBar done={list.done} total={list.total} />}
          <span className="cl-count">
            {list.done}/{list.total}
          </span>
          {isOpen && canOpen ? <span className="cl-dock-spacer" /> : <NextLine list={list} />}
        </button>
        {list.unsent ? (
          <span className="cl-dock-unsent" title="Claude se entera de lo que marcaste con tu próximo mensaje">
            {list.unsent} sin avisar
          </span>
        ) : null}
        <TareasBadge list={list} sessionId={sessionId} />
        {isOpen && canOpen ? (
          <button type="button" className="cl-dock-action is-on" data-plan-open="" aria-haspopup="dialog" aria-expanded={isPanelOpen} onClick={() => (isPanelOpen ? closePanel() : openPanel(sessionId, list.id))}>
            Abrir panel
          </button>
        ) : null}
        {canOpen ? (
          <button type="button" className="cl-dock-action is-icon cl-dock-chevron" aria-label={isOpen ? "Ocultar las próximas" : "Ver las próximas"} aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
            <ChevronIcon />
          </button>
        ) : null}
        <button type="button" className="cl-dock-action is-icon" aria-label="Ocultar la barra del plan" title="Ocultar (vuelve cuando Claude dé otra lista)" onClick={() => hide(sessionId, list.id)}>
          <svg fill="none" viewBox="0 0 14 14" width="12" height="12" aria-hidden="true">
            {CLOSE_X_PATHS}
          </svg>
        </button>
      </div>
      {isOpen && canOpen ? (
        <div className="cl-dock-list">
          {/* Every task still to do, about four in view and the rest a scroll away. */}
          <div className="cl-dock-scroll">
            {upcoming.map((item) => (
              <UpcomingItem key={item.key} item={item} listId={list.id} sessionId={sessionId} onCheck={(key) => setCheckedHere((current) => (current.includes(key) ? current : [...current, key]))} />
            ))}
          </div>
          <div className="cl-dock-more">
            {list.done} {list.done === 1 ? "hecha" : "hechas"} · {list.total - list.done} por hacer
          </div>
        </div>
      ) : null}
    </div>
  );
};
