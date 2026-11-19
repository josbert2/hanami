import { useState } from "react";
import { CLOSE_X_PATHS } from "@/components/icons/close-x";
import { CopyButton, itemHtml, NextLine, ProgressBar, SendGlyph, taskPrompt } from "./checklist";
import type { ChecklistItemView, ChecklistView, SessionChecklists } from "./checklist-model";
import { useChecklistDoc, useChecklistStore } from "./checklist-store";
import { useIsTaskSent, useSentTaskStore } from "./sent-task-store";

// Past this many items the per-task segments get too thin to read: the plain bar takes over.
const MAX_SEGMENTS = 12;
const UPCOMING_LIMIT = 3;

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
// with a segment per task and what's next; the chevron drops the next three, checkable right there. With the panel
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
  const shown = upcoming.slice(0, UPCOMING_LIMIT);
  const later = items.length - list.done - shown.filter((item) => item.status !== "done").length;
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
          {shown.map((item) => (
            <UpcomingItem key={item.key} item={item} listId={list.id} sessionId={sessionId} onCheck={(key) => setCheckedHere((current) => (current.includes(key) ? current : [...current, key]))} />
          ))}
          <div className="cl-dock-more">
            {list.done} {list.done === 1 ? "hecha" : "hechas"}
            {later > 0 ? ` · ${later} más después` : ""}
          </div>
        </div>
      ) : null}
    </div>
  );
};
