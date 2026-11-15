import { CLOSE_X_PATHS } from "@/components/icons/close-x";
import { useAssignToTeam } from "@/components/thread/team/task-assign";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { PLAN_DONE_LINGER_MS } from "@/constants";
import { Checklist, NextLine, ProgressBar, taskPrompt, tasksPrompt } from "./checklist";
import { composerActions } from "@/components/composer/composer-store";
import { useTaskPickStore } from "./task-pick-store";
import { openPlanView } from "./plan-view-store";
import type { ChecklistView } from "./checklist-model";
import { useChecklistDoc, useChecklistStore } from "./checklist-store";

const PANEL_WIDTH_PX = 440;
const PANEL_GAP_PX = 8;
const PANEL_EDGE_PX = 8;
const PANEL_INSET_PX = 12;
const PANEL_BOTTOM_ROOM_PX = 16;
// Under a pinned Entorno panel only when there's at least this much height left; otherwise beside it.
const STACK_MIN_HEIGHT_PX = 280;
const ENV_PINNED = ".env-panel.is-pinned:not(.plan-panel)";

export interface Placement {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
}

const ListIcon = () => (
  <svg className="env-icon" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
    <path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18h2" />
  </svg>
);

const PinIcon = ({ isOn }: { isOn: boolean }) => (
  <svg className="env-icon" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
    <path d="M9 4h6l-1 6 3 3v2H7v-2l3-3-1-6ZM12 15v5" fill={isOn ? "currentColor" : "none"} />
  </svg>
);

// Where the panel goes: hanging from the header's bottom edge at its right end (never over the tabs or the header).
// A pinned Entorno panel there already: below it when there's room, else to its left, so neither covers the other.
export const placeUnder = (header: Element): Placement => {
  const headerBox = header.getBoundingClientRect();
  const width = Math.min(PANEL_WIDTH_PX, window.innerWidth - PANEL_EDGE_PX * 2);
  let top = headerBox.bottom + PANEL_GAP_PX;
  let right = headerBox.right - PANEL_INSET_PX;
  const environment = document.querySelector(ENV_PINNED)?.getBoundingClientRect();
  if (environment) {
    const below = environment.bottom + PANEL_GAP_PX;
    if (window.innerHeight - below - PANEL_BOTTOM_ROOM_PX >= STACK_MIN_HEIGHT_PX) {
      top = below;
      right = environment.right;
    } else {
      right = environment.left - PANEL_GAP_PX;
    }
  }
  const left = Math.min(Math.max(PANEL_EDGE_PX, right - width), window.innerWidth - width - PANEL_EDGE_PX);
  return { top, left, width, maxHeight: Math.max(160, window.innerHeight - top - PANEL_BOTTOM_ROOM_PX) };
};

// Picked tasks: the bar takes the "next" line's place, to send them in one message or one after another.
const PickBar = ({ list }: { list: ChecklistView }) => {
  const picked = useTaskPickStore((state) => (state.listId === list.id ? state.picked : null));
  const assignToTeam = useAssignToTeam();
  const order = list.phases.flatMap((phase) => phase.items).filter((item) => picked?.[item.key]);
  if (!order.length) return <NextLine list={list} />;
  const texts = order.map((item) => item.text);
  const send = (prompts: string[]) => {
    composerActions().requestTaskSend(prompts);
    useTaskPickStore.getState().clear();
  };
  return (
    <div className="plan-pick">
      <span className="plan-pick-count">
        {order.length} {order.length === 1 ? "seleccionada" : "seleccionadas"}
      </span>
      <button type="button" className="plan-pick-btn is-main" onClick={() => send([texts.length === 1 ? taskPrompt(texts.join("")) : tasksPrompt(texts)])}>
        Enviar juntas
      </button>
      {order.length > 1 ? (
        <button
          type="button"
          className="plan-pick-btn"
          title="Una tarea a cada agente libre de la sesión; las demás quedan en cola"
          onClick={() => {
            void assignToTeam(texts);
            useTaskPickStore.getState().clear();
          }}
        >
          Repartir entre libres
        </button>
      ) : null}
      <button type="button" className="plan-pick-btn is-icon" aria-label="Limpiar la selección" title="Limpiar la selección" onClick={() => useTaskPickStore.getState().clear()}>
        <svg fill="none" className="env-icon" viewBox="0 0 14 14" width="12" height="12" aria-hidden="true">
          {CLOSE_X_PATHS}
        </svg>
      </button>
    </div>
  );
};

interface PlanPanelBodyProps {
  list: ChecklistView;
  /** Every list of the session, newest first: a later answer can start its own list and leave the plan behind. */
  lists: ChecklistView[];
  sessionId: string;
  isPinned: boolean;
  onTogglePin: () => void;
  onClose: () => void;
}

const PlanPanelBody = ({ list, lists, sessionId, isPinned, onTogglePin, onClose }: PlanPanelBodyProps) => (
  <>
    <div className="plan-panel-head">
      {lists.length > 1 ? (
        <label className="plan-panel-switch" title="Otras listas de esta sesión">
          <select value={list.id} aria-label="Lista que se muestra" onChange={(event) => useChecklistStore.getState().openPanel(sessionId, event.target.value)}>
            {lists.map((option) => (
              <option key={option.id} value={option.id}>
                {option.title} · {option.done}/{option.total}
              </option>
            ))}
          </select>
          <svg className="env-icon" viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </label>
      ) : (
        <span className="plan-panel-title">{list.title}</span>
      )}
      {list.isPhased ? (
        <button type="button" className="plan-panel-action" title="Ver el plan completo, una columna por fase" onClick={() => openPlanView(sessionId, list.id)}>
          Ver plan
        </button>
      ) : null}
      <button type="button" className={`plan-panel-action${isPinned ? " is-on" : ""}`} aria-pressed={isPinned} title={isPinned ? "Desfijar: se cierra con clic afuera o Esc" : "Fijar: queda abierto y flotante, también al recargar"} onClick={onTogglePin}>
        <PinIcon isOn={isPinned} />
        {isPinned ? "Fijado" : "Fijar"}
      </button>
      <button type="button" className="plan-panel-action is-icon" aria-label="Cerrar el panel del plan" title="Cerrar" onClick={onClose}>
        <svg fill="none" className="env-icon" viewBox="0 0 14 14" width="13" height="13" aria-hidden="true">
          {CLOSE_X_PATHS}
        </svg>
      </button>
    </div>
    <div className="plan-panel-progress">
      <span className="cl-count">
        {list.isPhased ? `${list.phases.length} fases · ` : ""}
        {list.done}/{list.total}
      </span>
      <ProgressBar done={list.done} total={list.total} />
    </div>
    <div className="plan-panel-next">
      <PickBar list={list} />
    </div>
    <Checklist list={list} sessionId={sessionId} variant="dock" />
    {list.unsent ? (
      <p className="plan-panel-unsent">
        {list.unsent} {list.unsent === 1 ? "cambio va" : "cambios van"} con tu próximo mensaje
      </p>
    ) : null}
  </>
);

// The plan at the top right of the thread header, next to Entorno: a pill with the progress that opens the session's
// plan panel. Like Entorno: Esc or a click outside closes it, and pinned (Fijar) it stays open and floating, per
// session and across reloads, with an X to close it. The cards in the thread and the bar over the composer open it too.
export const PlanButton = () => {
  const { sessionId, checklists } = useChecklistStore((state) => state.current);
  const openSessionId = useChecklistStore((state) => state.openSessionId);
  const { openPanel, closePanel, setPinned } = useChecklistStore.getState();
  const doc = useChecklistDoc(sessionId);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [placement, setPlacement] = useState<Placement | null>(null);
  const list = (doc.panelListId ? checklists.lists[doc.panelListId] : undefined) ?? (checklists.activeId ? checklists.lists[checklists.activeId] : undefined);
  const isPinned = doc.isPinned;
  const isOpen = Boolean(sessionId && list && (isPinned || openSessionId === sessionId));

  const place = useCallback(() => {
    const header = triggerRef.current?.closest(".thread-header");
    if (!header) return;
    const next = placeUnder(header);
    setPlacement((current) => (current && current.top === next.top && current.left === next.left && current.width === next.width && current.maxHeight === next.maxHeight ? current : next));
  }, []);

  useLayoutEffect(() => {
    if (!isOpen) return setPlacement(null);
    // Entorno pinned or unpinned, opened, closed or resized: the plan moves out of its way. Only body's children (the
    // portals) and Entorno's own class are watched, never the thread.
    const resize = new ResizeObserver(place);
    const environmentClass = new MutationObserver(place);
    const watchEnvironment = () => {
      resize.disconnect();
      environmentClass.disconnect();
      const environment = document.querySelector(".env-panel:not(.plan-panel)");
      if (environment) {
        resize.observe(environment);
        environmentClass.observe(environment, { attributes: true, attributeFilter: ["class"] });
      }
      place();
    };
    const portals = new MutationObserver(watchEnvironment);
    portals.observe(document.body, { childList: true });
    watchEnvironment();
    window.addEventListener("resize", place);
    return () => {
      resize.disconnect();
      environmentClass.disconnect();
      portals.disconnect();
      window.removeEventListener("resize", place);
    };
  }, [isOpen, place]);

  useEffect(() => {
    if (!isOpen || isPinned) return;
    const onPointer = (event: PointerEvent) => {
      if (!(event.target instanceof Element)) return;
      if (panelRef.current?.contains(event.target) || triggerRef.current?.contains(event.target) || event.target.closest("[data-plan-open]")) return;
      closePanel();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || document.querySelector("dialog[open]")) return;
      event.stopPropagation();
      closePanel();
      triggerRef.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer, true);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onPointer, true);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [isOpen, isPinned, closePanel]);

  // A finished plan stays a moment in the header (to see it land on N/N), then steps aside; its card stays in the thread.
  const isComplete = Boolean(list && list.total > 0 && list.done === list.total);
  const [isRetired, setIsRetired] = useState(false);
  useEffect(() => {
    setIsRetired(false);
    if (!isComplete) return;
    const timer = window.setTimeout(() => setIsRetired(true), PLAN_DONE_LINGER_MS);
    return () => window.clearTimeout(timer);
  }, [isComplete, list?.id]);

  if (!sessionId || !list || (isRetired && !isOpen && !isPinned)) return null;
  const tip = `Plan: ${list.title} · ${list.done}/${list.total}`;
  return (
    <>
      <button
        type="button"
        ref={triggerRef}
        className={`env-trigger plan-trigger${isOpen ? " is-open" : ""}`}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-label={tip}
        data-tip={isOpen ? undefined : tip}
        onClick={() => (isPinned ? undefined : isOpen ? closePanel() : openPanel(sessionId, doc.panelListId))}
      >
        <ListIcon />
        <span className="plan-trigger-count">
          {list.done}/{list.total}
        </span>
        <ProgressBar done={list.done} total={list.total} isMini />
      </button>
      {isOpen && placement
        ? createPortal(
            <div
              ref={panelRef}
              className={`env-panel plan-panel${isPinned ? " is-fixed" : ""}`}
              role="dialog"
              aria-label={`Plan: ${list.title}`}
              style={{ top: `${placement.top}px`, left: `${placement.left}px`, width: `${placement.width}px`, maxHeight: `${placement.maxHeight}px` }}
            >
              <PlanPanelBody
                list={list}
                lists={Object.values(checklists.lists).sort((first, second) => second.updatedAt - first.updatedAt)}
                sessionId={sessionId}
                isPinned={isPinned}
                onTogglePin={() => setPinned(sessionId, !isPinned)}
                onClose={() => {
                  if (isPinned) setPinned(sessionId, false);
                  closePanel();
                  triggerRef.current?.focus();
                }}
              />
            </div>,
            document.body,
          )
        : null}
    </>
  );
};
