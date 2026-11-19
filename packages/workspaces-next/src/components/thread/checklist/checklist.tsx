import { TaskAssign } from "@/components/thread/team/task-assign";
import { memo, type MouseEvent, useId, useState } from "react";
import { PixelLoader } from "@/components/loaders";
import "@/styles/checklist.css";
import { inlineMarkdown } from "../markdown/inline-markdown";
import { escapeHtml } from "../utils/escape-html";
import type { ChecklistChange, ChecklistItemView, ChecklistPhaseView, ChecklistView } from "./checklist-model";
import type { ChecklistStatus } from "./checklist-parse";
import { useChecklistStore } from "./checklist-store";
import { useIsTaskSent, useSentTaskStore } from "./sent-task-store";
import { useTaskPickStore } from "./task-pick-store";
import { openPlanView } from "./plan-view-store";

const percent = (done: number, total: number) => `${total ? Math.round((done / total) * 100) : 0}%`;
export const itemHtml = (text: string) => inlineMarkdown(escapeHtml(text));

export const ProgressBar = ({ done, total, isMini = false }: { done: number; total: number; isMini?: boolean }) => (
  <span className={`cl-bar${isMini ? " is-mini" : ""}${total && done === total ? " is-complete" : ""}`} role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label={`${done} de ${total} listos`}>
    <i style={{ width: percent(done, total) }} />
  </span>
);

const Chevron = () => (
  <svg className="cl-chevron" viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
    <path d="m9 6 6 6-6 6" />
  </svg>
);

const CheckGlyph = () => (
  <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
    <path d="M5 12.5 10 17 19 7.5" />
  </svg>
);

const PhaseMark = ({ state }: { state: ChecklistPhaseView["state"] }) => (
  <span className={`cl-phase-mark is-${state}`} aria-hidden="true">
    {state === "done" ? <CheckGlyph /> : null}
  </span>
);

export const SendGlyph = () => (
  <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
    <path d="M12 19V5M5 12l7-7 7 7" />
  </svg>
);

export const taskPrompt = (text: string) => `Haz solo esta tarea del plan: «${text}»`;
export const tasksPrompt = (texts: string[]) => `Haz estas tareas del plan, en orden:\n${texts.map((text) => `- ${text}`).join("\n")}`;

const PickGlyph = ({ isOn }: { isOn: boolean }) => (
  <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
    {isOn ? <path d="M5 12.5 10 17 19 7.5" /> : <path d="M12 5v14M5 12h14" />}
  </svg>
);

const STATUS_LABEL: Record<ChecklistStatus, string> = { done: "listo", running: "en curso", pending: "pendiente" };
export const PHASE_STATE_LABEL: Record<ChecklistPhaseView["state"], string> = { done: "Lista", running: "En curso", blocked: "Bloqueada", pending: "Pendiente" };

// "45 min", "3 h", "2 d": how long a phase took (or has been going).
export const spanText = (ms: number) => {
  const minutes = Math.max(1, Math.round(ms / 60000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(minutes / 60);
  return hours < 48 ? `${hours} h` : `${Math.round(hours / 24)} d`;
};

/** A plan's phase details: objective, "listo cuando", why it's blocked, who, dates and how long it took. */
export const PhaseDetails = ({ phase }: { phase: ChecklistPhaseView }) => {
  const { meta } = phase;
  const took = phase.startedAt && phase.finishedAt ? `Tomó ${spanText(phase.finishedAt - phase.startedAt)}` : phase.startedAt && phase.state !== "done" ? `Lleva ${spanText(Date.now() - phase.startedAt)}` : null;
  const facts = [meta.owner ? `Responsable: ${meta.owner}` : null, meta.dates ? `Fechas: ${meta.dates}` : null, took].filter(Boolean);
  if (!meta.goal && !meta.doneWhen && !meta.blockedReason && !facts.length && phase.state !== "blocked") return null;
  return (
    <div className="cl-phase-meta">
      {phase.state === "blocked" ? <p className="cl-phase-blocked">Bloqueada{meta.blockedReason ? `: ${meta.blockedReason}` : ""}</p> : null}
      {meta.goal ? (
        <p>
          <b>Objetivo</b> <span dangerouslySetInnerHTML={{ __html: itemHtml(meta.goal) }} />
        </p>
      ) : null}
      {meta.doneWhen ? (
        <p>
          <b>Listo cuando</b> <span dangerouslySetInnerHTML={{ __html: itemHtml(meta.doneWhen) }} />
        </p>
      ) : null}
      {facts.length ? <p className="cl-phase-facts">{facts.join("  ·  ")}</p> : null}
    </div>
  );
};

interface ItemProps {
  item: ChecklistItemView;
  listId: string;
  sessionId: string | null;
}

// Copies the task as you read it (notes under it included), without the markdown marks.
export const CopyButton = ({ item }: { item: ChecklistItemView }) => {
  const [isCopied, setIsCopied] = useState(false);
  const copy = (event: MouseEvent<HTMLButtonElement>) => {
    // Inside the dock's label a click would also check the task.
    event.preventDefault();
    const body = event.currentTarget.closest(".cl-item, .cl-dock-item")?.querySelector<HTMLElement>(".cl-body, .cl-text, .cl-dock-item-text");
    const text = body?.innerText.trim() || [item.text, ...(item.notes ?? [])].join("\n");
    void navigator.clipboard.writeText(text).then(() => {
      setIsCopied(true);
      window.setTimeout(() => setIsCopied(false), 1200);
    });
  };
  return (
    <button type="button" className="cl-copy" data-copied={isCopied || undefined} title={isCopied ? "Copiado" : "Copiar el texto"} aria-label={isCopied ? "Copiado" : "Copiar el texto"} onClick={copy}>
      <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
        {isCopied ? <path d="m5 12 4.5 4.5L19 7" /> : <><rect x="8" y="8" width="12" height="12" rx="3" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></>}
      </svg>
    </button>
  );
};

const ChecklistItem = memo(({ item, listId, sessionId }: ItemProps) => {
  const id = useId();
  const toggle = useChecklistStore((state) => state.toggle);
  const isPicked = useTaskPickStore((state) => state.listId === listId && Boolean(state.picked[item.key]));
  const isDone = item.status === "done";
  const isSent = useIsTaskSent(sessionId, listId, item.key) && !isDone;
  const status = isSent ? "running" : item.status;
  const setDone = (done: boolean) => {
    if (sessionId) toggle(sessionId, listId, item.key, item.text, done, item.claudeStatus === "done");
  };
  // The text toggles too, except where it holds its own link or chip, or when you were selecting it to copy.
  const onTextClick = (event: MouseEvent<HTMLSpanElement>) => {
    if (event.target instanceof Element && event.target.closest("a, button, .file-chip, .local-file")) return;
    if (window.getSelection()?.toString().trim()) return;
    setDone(!isDone);
  };
  const who = item.by === "user" ? "Lo marcaste tú" : "Según Claude";
  return (
    <li className="cl-item" data-picked={isPicked || undefined} data-status={status} data-depth={item.depth || undefined} data-by={item.by}>
      <input
        id={id}
        type="checkbox"
        className="cl-box"
        checked={isDone}
        disabled={!sessionId}
        aria-describedby={`${id}-state`}
        onChange={(event) => setDone(event.target.checked)}
      />
      {item.notes?.length || item.files?.length ? (
        <span className="cl-body">
          <span className="cl-text" onClick={sessionId ? onTextClick : undefined} dangerouslySetInnerHTML={{ __html: itemHtml(item.text) }} />
          {item.notes?.map((note, noteIndex) => (
            <span key={noteIndex} className="cl-note" dangerouslySetInnerHTML={{ __html: itemHtml(note) }} />
          ))}
          {item.files?.length ? (
            <span className="cl-files">
              {item.files.map((file) => (
                <code key={file} title={file}>
                  {file.split("/").pop()}
                </code>
              ))}
            </span>
          ) : null}
        </span>
      ) : (
        <span className="cl-text" onClick={sessionId ? onTextClick : undefined} dangerouslySetInnerHTML={{ __html: itemHtml(item.text) }} />
      )}
      <span id={`${id}-state`} className="cl-sr">
        {STATUS_LABEL[item.status]}. {who}
        {item.isUnsent ? ". Se le avisa a Claude con tu próximo mensaje" : ""}
      </span>
      {status === "running" ? <PixelLoader className="cl-loader" ariaLabel={isSent ? "Procesando" : "En curso"} /> : null}
      {item.isUnsent ? <span className="cl-unsent" title="Se le avisa a Claude con tu próximo mensaje" aria-hidden="true" /> : null}
      <CopyButton item={item} />
      {sessionId && !isDone ? (
        <button type="button" className="cl-pick" aria-pressed={isPicked} title={isPicked ? "Quitar de la selección" : "Seleccionar para enviar junto con otras"} aria-label={isPicked ? "Quitar de la selección" : "Seleccionar esta tarea"} onClick={() => useTaskPickStore.getState().toggle(listId, item.key, item.text)}>
          <PickGlyph isOn={isPicked} />
        </button>
      ) : null}
      {sessionId && !isDone ? (
        <TaskAssign sessionId={sessionId} text={item.text} />
      ) : null}
      {sessionId && !isDone && !isSent ? (
        <button type="button" className="cl-send" title="Enviar esta tarea a Claude" aria-label="Enviar esta tarea a Claude" onClick={() => useSentTaskStore.getState().send({ sessionId, listId, key: item.key, text: item.text }, taskPrompt(item.text))}>
          <SendGlyph />
        </button>
      ) : null}
    </li>
  );
});

export const ItemList = ({ items, listId, sessionId }: { items: ChecklistItemView[]; listId: string; sessionId: string | null }) => (
  <ul className="cl-items">
    {items.map((item) => (
      <ChecklistItem key={item.key} item={item} listId={listId} sessionId={sessionId} />
    ))}
  </ul>
);

interface ChecklistProps {
  list: ChecklistView;
  sessionId: string | null;
  variant?: "message" | "dock";
}

// A checklist from Claude's answer or from its TodoWrite list: phases fold (complete ones start folded), every item
// has a real checkbox (Space toggles it) and the progress shows per phase and for the whole list.
export const Checklist = memo(({ list, sessionId, variant = "message" }: ChecklistProps) => {
  const [openPhases, setOpenPhases] = useState<Record<number, boolean>>({});
  const isComplete = list.total > 0 && list.done === list.total;
  return (
    <div className={`cl is-${variant}`} data-list={list.id} data-complete={isComplete || undefined}>
      {variant === "message" ? (
        <div className="cl-head">
          <span className="cl-title">{list.title}</span>
          <span className="cl-count">
            {list.done}/{list.total}
          </span>
          <ProgressBar done={list.done} total={list.total} />
        </div>
      ) : null}
      <div className="cl-scroll">
        {list.total === 0 ? <p className="cl-empty">La lista está vacía por ahora.</p> : null}
        {list.isPhased
          ? list.phases.map((phase, index) => {
              const isOpen = openPhases[index] ?? phase.state !== "done";
              return (
                <section key={index} className="cl-phase" data-state={phase.state} data-open={isOpen}>
                  <button type="button" className="cl-phase-head" aria-expanded={isOpen} onClick={() => setOpenPhases((current) => ({ ...current, [index]: !isOpen }))}>
                    <Chevron />
                    <PhaseMark state={phase.state} />
                    <span className="cl-phase-title">{phase.title ?? `Fase ${index + 1}`}</span>
                    {phase.state === "blocked" ? <span className="cl-phase-chip is-blocked">Bloqueada</span> : null}
                    {phase.meta.owner ? <span className="cl-phase-owner" title={`Responsable: ${phase.meta.owner}`}>{phase.meta.owner}</span> : null}
                    <span className="cl-count">
                      {phase.done}/{phase.total}
                    </span>
                    <ProgressBar done={phase.done} total={phase.total} isMini />
                  </button>
                  {isOpen ? (
                    <div className="cl-phase-body">
                      {phase.description ? <p className="cl-phase-desc" dangerouslySetInnerHTML={{ __html: itemHtml(phase.description) }} /> : null}
                      <PhaseDetails phase={phase} />
                      <ItemList items={phase.items} listId={list.id} sessionId={sessionId} />
                    </div>
                  ) : null}
                </section>
              );
            })
          : list.phases.map((phase, index) => <ItemList key={index} items={phase.items} listId={list.id} sessionId={sessionId} />)}
      </div>
      {isComplete ? (
        <div className="cl-done">Todo listo ✓</div>
      ) : null}
    </div>
  );
});

// Claude marking items of a list it already gave (it only wrote the lines that changed): a compact note, the list
// itself lives above and in the dock.
export const ChecklistUpdate = memo(({ list, changes }: { list: ChecklistView | undefined; changes: ChecklistChange[] }) => (
  <div className="cl-update">
    <span className="cl-update-head">
      <CheckGlyph />
      Avance en «{list?.title ?? "la lista"}»
      {list ? (
        <span className="cl-count">
          {list.done}/{list.total}
        </span>
      ) : null}
    </span>
    <ul>
      {changes.map((change, index) => (
        <li key={index} data-status={change.status}>
          <span className="cl-update-mark" aria-label={STATUS_LABEL[change.status]} />
          <span dangerouslySetInnerHTML={{ __html: itemHtml(change.text) }} />
        </li>
      ))}
    </ul>
  </div>
));

/** What the list shows as "next": the item in progress, else the first not done. */
export const nextItemOf = (list: ChecklistView) => {
  const items = list.phases.flatMap((phase) => phase.items);
  return items.find((item) => item.status === "running") ?? items.find((item) => item.status !== "done") ?? null;
};

export const NextLine = ({ list }: { list: ChecklistView }) => {
  const next = nextItemOf(list);
  if (list.total > 0 && list.done === list.total) return <span className="cl-next is-done">Todo listo ✓</span>;
  if (!next) return <span className="cl-next">Sin tareas por ahora</span>;
  return (
    <span className="cl-next">
      <b>{next.status === "running" ? "En curso" : "Siguiente"}</b>
      <span dangerouslySetInnerHTML={{ __html: itemHtml(next.text) }} />
    </span>
  );
};

// In the thread a plan is a compact card (title, progress, what's next); the whole checklist lives in the plan panel.
export const ChecklistCard = memo(({ list, sessionId }: { list: ChecklistView; sessionId: string | null }) => {
  const openPanel = useChecklistStore((state) => state.openPanel);
  const phases = list.isPhased ? `${list.phases.length} fases · ` : "";
  return (
    <div className="cl-card" data-list={list.id} data-complete={(list.total > 0 && list.done === list.total) || undefined}>
      <div className="cl-card-top">
        <svg className="cl-card-icon" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
          <path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18h2" />
        </svg>
        <span className="cl-card-title">{list.title}</span>
        <span className="cl-count">
          {phases}
          {list.done}/{list.total}
        </span>
        <ProgressBar done={list.done} total={list.total} />
      </div>
      <div className="cl-card-bottom">
        <NextLine list={list} />
        {list.unsent ? <span className="cl-card-unsent" title="Claude se entera con tu próximo mensaje">{list.unsent} sin avisar</span> : null}
        {list.isPhased ? (
          <button type="button" className="cl-card-open is-ghost" disabled={!sessionId} onClick={() => sessionId && openPlanView(sessionId, list.id)}>
            Ver plan
          </button>
        ) : null}
        <button type="button" className="cl-card-open" data-plan-open="" disabled={!sessionId} onClick={() => sessionId && openPanel(sessionId, list.id)}>
          Abrir panel
        </button>
      </div>
    </div>
  );
});
