import { CLOSE_X_PATHS } from "@/components/icons/close-x";
import { NextLine, ProgressBar } from "./checklist";
import type { SessionChecklists } from "./checklist-model";
import { useChecklistDoc, useChecklistStore } from "./checklist-store";

const ListIcon = () => (
  <svg className="cl-dock-icon" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
    <path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18h2" />
  </svg>
);

interface ChecklistDockProps {
  checklists: SessionChecklists;
  sessionId: string | null;
}

// Quick access to the session's active plan over the composer: one line with the progress and what comes next; a
// click opens the plan panel. With the panel pinned it's redundant and steps aside. Hiding it lasts until Claude gives
// another list.
export const ChecklistDock = ({ checklists, sessionId }: ChecklistDockProps) => {
  const doc = useChecklistDoc(sessionId);
  const isPanelOpen = useChecklistStore((state) => state.openSessionId === sessionId);
  const { hide, openPanel, closePanel } = useChecklistStore.getState();
  const list = checklists.activeId ? checklists.lists[checklists.activeId] : undefined;
  if (!list || !sessionId || doc.isPinned || doc.hidden.includes(list.id)) return null;
  return (
    <div className="cl-dock" data-complete={(list.total > 0 && list.done === list.total) || undefined}>
      <div className="cl-dock-bar">
        <button type="button" className="cl-dock-toggle" data-plan-open="" aria-expanded={isPanelOpen} aria-haspopup="dialog" title="Abrir el panel del plan" onClick={() => (isPanelOpen ? closePanel() : openPanel(sessionId, list.id))}>
          <ListIcon />
          <span className="cl-dock-title">{list.title}</span>
          <span className="cl-count">
            {list.done}/{list.total}
          </span>
          <ProgressBar done={list.done} total={list.total} />
          <NextLine list={list} />
        </button>
        {list.unsent ? (
          <span className="cl-dock-unsent" title="Claude se entera de lo que marcaste con tu próximo mensaje">
            {list.unsent} {list.unsent === 1 ? "cambio va" : "cambios van"} con tu próximo mensaje
          </span>
        ) : null}
        <button type="button" className="cl-dock-action is-icon" aria-label="Ocultar la barra del plan" title="Ocultar (vuelve cuando Claude dé otra lista)" onClick={() => hide(sessionId, list.id)}>
          <svg fill="none" viewBox="0 0 14 14" width="12" height="12" aria-hidden="true">
            {CLOSE_X_PATHS}
          </svg>
        </button>
      </div>
    </div>
  );
};
