import { CLOSE_X_PATHS } from "@/components/icons/close-x";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { ItemList, PHASE_STATE_LABEL, PhaseDetails, ProgressBar } from "./checklist";
import { useChecklistStore } from "./checklist-store";
import { closePlanView, usePlanViewStore } from "./plan-view-store";

// The plan as a roadmap, apart from the small panel: one column per phase with its state, objective, "listo cuando",
// owner, dates, how long it took and its tasks (subtasks, notes and files included), all still clickable. Esc or the
// X closes it. Only for the session on screen (the lists come from its thread).
export const PlanView = () => {
  const open = usePlanViewStore((state) => state.open);
  const current = useChecklistStore((state) => state.current);
  const list = open && current.sessionId === open.sessionId ? current.checklists.lists[open.listId] : undefined;

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      closePlanView();
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [open]);

  // Leaving the session closes it.
  useEffect(() => {
    if (open && current.sessionId !== open.sessionId) closePlanView();
  }, [open, current.sessionId]);

  if (!open || !list) return null;
  const blocked = list.phases.filter((phase) => phase.state === "blocked").length;
  return createPortal(
    <div className="pv-backdrop" onPointerDown={(event) => event.target === event.currentTarget && closePlanView()}>
      <div className="pv" role="dialog" aria-modal="true" aria-label={`Plan: ${list.title}`}>
        <header className="pv-head">
          <div className="pv-title">
            <h2>{list.title}</h2>
            <span>
              {list.phases.length} {list.phases.length === 1 ? "fase" : "fases"} · {list.done}/{list.total} tareas
              {blocked ? ` · ${blocked} ${blocked === 1 ? "bloqueada" : "bloqueadas"}` : ""}
            </span>
          </div>
          <ProgressBar done={list.done} total={list.total} />
          <button type="button" className="plan-panel-action is-icon" aria-label="Cerrar el plan" title="Cerrar (Esc)" onClick={closePlanView}>
            <svg fill="none" className="env-icon" viewBox="0 0 14 14" width="14" height="14" aria-hidden="true">
              {CLOSE_X_PATHS}
            </svg>
          </button>
        </header>
        <div className="pv-columns">
          {list.phases.map((phase, index) => (
            <section key={index} className="pv-phase" data-state={phase.state}>
              <div className="pv-phase-head">
                <span className="pv-phase-step">{index + 1}</span>
                <span className="pv-phase-title">{phase.title ?? `Fase ${index + 1}`}</span>
                <span className={`pv-chip is-${phase.state}`}>{PHASE_STATE_LABEL[phase.state]}</span>
              </div>
              <div className="pv-phase-progress">
                <span className="cl-count">
                  {phase.done}/{phase.total}
                </span>
                <ProgressBar done={phase.done} total={phase.total} />
              </div>
              <PhaseDetails phase={phase} />
              <div className="cl is-dock pv-items">
                <ItemList items={phase.items} listId={list.id} sessionId={open.sessionId} />
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  );
};
