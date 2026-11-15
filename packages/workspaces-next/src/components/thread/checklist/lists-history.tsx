import { CLOSE_X_PATHS } from "@/components/icons/close-x";
import { useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNow } from "@/hooks/use-now";
import { relativeTime } from "@/utils/relative-time";
import { ProgressBar } from "./checklist";
import { type ArchivedList, forgetArchivedList, listNameOf, renameArchivedList, sessionListIdOf, useListHistory } from "./checklist-history";
import { useChecklistDoc, useChecklistStore } from "./checklist-store";
import { type Placement, placeUnder } from "./plan-panel";

const STATUS_MARK: Record<ArchivedList["phases"][number]["items"][number]["status"], string> = { done: "✓", running: "•", pending: "○" };
const FORGET_CONFIRM_MS = 3000;

const HistoryIcon = () => (
  <svg className="env-icon" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2" />
  </svg>
);

interface ArchivedRowProps {
  list: ArchivedList;
  workspaceId: string;
  now: number;
  isActive: boolean;
  onOpen: (sessionId: string) => void;
  onActivate: (list: ArchivedList) => void;
}

const ArchivedRow = ({ list, workspaceId, now, isActive, onOpen, onActivate }: ArchivedRowProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [draftName, setDraftName] = useState<string | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);
  const timer = useRef(0);
  const forget = () => {
    if (!isConfirming) {
      setIsConfirming(true);
      timer.current = window.setTimeout(() => setIsConfirming(false), FORGET_CONFIRM_MS);
      return;
    }
    window.clearTimeout(timer.current);
    forgetArchivedList(workspaceId, list.id);
  };
  const saveName = () => {
    if (draftName !== null) renameArchivedList(workspaceId, list.id, draftName);
    setDraftName(null);
  };
  return (
    <li className="lh-row" data-complete={list.completedAt ? "" : undefined} data-active={isActive || undefined}>
      {draftName !== null ? (
        <form
          className="lh-rename"
          onSubmit={(event) => {
            event.preventDefault();
            saveName();
          }}
        >
          <input value={draftName} onChange={(event) => setDraftName(event.target.value)} onBlur={saveName} onKeyDown={(event) => event.key === "Escape" && (event.stopPropagation(), setDraftName(null))} placeholder={list.title} aria-label="Nombre de la lista" autoFocus />
        </form>
      ) : null}
      <button type="button" className="lh-row-main" aria-expanded={isOpen} hidden={draftName !== null} onClick={() => setIsOpen(!isOpen)}>
        <span className="lh-row-text">
          <b>
            {listNameOf(list)}
            {isActive ? <em className="lh-active">Activa</em> : null}
          </b>
          <span>
            {list.sessionTitle ? `${list.sessionTitle} · ` : ""}
            {list.completedAt ? `terminada ${relativeTime(list.completedAt, now)}` : relativeTime(list.updatedAt, now)}
          </span>
        </span>
        <span className="cl-count">
          {list.done}/{list.total}
        </span>
        <ProgressBar done={list.done} total={list.total} isMini />
      </button>
      {isOpen ? (
        <div className="lh-detail">
          {list.phases.map((phase, index) => (
            <div key={index} className="lh-phase">
              {list.isPhased && phase.title ? <p className="lh-phase-title">{phase.title}</p> : null}
              <ul>
                {phase.items.map((item, itemIndex) => (
                  <li key={itemIndex} data-status={item.status}>
                    <span aria-hidden="true">{STATUS_MARK[item.status]}</span>
                    {item.text}
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div className="lh-actions">
            {isActive ? null : (
              <button type="button" className="plan-pick-btn is-main" title="La deja como el plan de la cabecera de su sesión" onClick={() => onActivate(list)}>
                Activar
              </button>
            )}
            <button type="button" className="plan-pick-btn" onClick={() => setDraftName(listNameOf(list))}>
              Renombrar
            </button>
            <button type="button" className="plan-pick-btn" onClick={() => onOpen(list.sessionId)}>
              Abrir la sesión
            </button>
            <button type="button" className={`plan-pick-btn${isConfirming ? " is-danger" : ""}`} onClick={forget}>
              {isConfirming ? "¿Quitar del historial?" : "Quitar"}
            </button>
          </div>
        </div>
      ) : null}
    </li>
  );
};

// Listas: every list this workspace's sessions gave (checklist-history.ts), the ones in progress first and then the
// finished ones, newest first. A list opens to show its items as they were left; from there, back to its session.
export const ListsHistoryButton = ({ workspaceId }: { workspaceId: string }) => {
  const lists = useListHistory(workspaceId);
  const current = useChecklistStore((state) => state.current);
  const currentDoc = useChecklistDoc(current.sessionId);
  // The plan the header shows for the session on screen: the one you picked, else the session's latest.
  const activeListId = current.sessionId ? (currentDoc.panelListId ?? current.checklists.activeId) : null;
  const isActive = (list: ArchivedList) => list.sessionId === current.sessionId && sessionListIdOf(list) === activeListId;
  const navigate = useNavigate();
  const now = useNow();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [placement, setPlacement] = useState<Placement | null>(null);

  const place = useCallback(() => {
    const header = triggerRef.current?.closest(".thread-header");
    if (header) setPlacement(placeUnder(header));
  }, []);
  useLayoutEffect(() => {
    if (!isOpen) return setPlacement(null);
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [isOpen, place]);
  useEffect(() => {
    if (!isOpen) return;
    const onPointer = (event: PointerEvent) => {
      if (event.target instanceof Element && !panelRef.current?.contains(event.target) && !triggerRef.current?.contains(event.target)) setIsOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      setIsOpen(false);
      triggerRef.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer, true);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onPointer, true);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [isOpen]);

  if (!lists.length) return null;
  const inProgress = lists.filter((list) => !list.completedAt);
  const finished = lists.filter((list) => list.completedAt).sort((first, second) => (second.completedAt ?? 0) - (first.completedAt ?? 0));
  const open = (sessionId: string) => {
    setIsOpen(false);
    void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId, sessionId } });
  };
  // Activar: that list becomes the plan of its session's header (and its panel opens), going to the session if needed.
  const activate = (list: ArchivedList) => {
    if (list.sessionId !== current.sessionId) open(list.sessionId);
    else setIsOpen(false);
    useChecklistStore.getState().openPanel(list.sessionId, sessionListIdOf(list));
  };
  const tip = `Listas de este workspace · ${inProgress.length} en curso, ${finished.length} terminadas`;
  return (
    <>
      <button type="button" ref={triggerRef} className={`env-trigger lh-trigger${isOpen ? " is-open" : ""}`} aria-haspopup="dialog" aria-expanded={isOpen} aria-label={tip} data-tip={isOpen ? undefined : tip} onClick={() => setIsOpen(!isOpen)}>
        <HistoryIcon />
        <span className="plan-trigger-count">{lists.length}</span>
      </button>
      {isOpen && placement
        ? createPortal(
            <div ref={panelRef} className="env-panel plan-panel lh-panel" role="dialog" aria-label="Listas de este workspace" style={{ top: `${placement.top}px`, left: `${placement.left}px`, width: `${placement.width}px`, maxHeight: `${placement.maxHeight}px` }}>
              <div className="plan-panel-head">
                <span className="plan-panel-title">Listas</span>
                <button type="button" className="plan-panel-action is-icon" aria-label="Cerrar" title="Cerrar" onClick={() => setIsOpen(false)}>
                  <svg fill="none" className="env-icon" viewBox="0 0 14 14" width="13" height="13" aria-hidden="true">
                    {CLOSE_X_PATHS}
                  </svg>
                </button>
              </div>
              <div className="lh-scroll">
                {inProgress.length ? (
                  <section>
                    <h4 className="lh-heading">En curso · {inProgress.length}</h4>
                    <ul className="lh-list">
                      {inProgress.map((list) => (
                        <ArchivedRow key={list.id} list={list} workspaceId={workspaceId} now={now} isActive={isActive(list)} onOpen={open} onActivate={activate} />
                      ))}
                    </ul>
                  </section>
                ) : null}
                {finished.length ? (
                  <section>
                    <h4 className="lh-heading">Terminadas · {finished.length}</h4>
                    <ul className="lh-list">
                      {finished.map((list) => (
                        <ArchivedRow key={list.id} list={list} workspaceId={workspaceId} now={now} isActive={isActive(list)} onOpen={open} onActivate={activate} />
                      ))}
                    </ul>
                  </section>
                ) : null}
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
};
