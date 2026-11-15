import { CloseX } from "@/components/icons/close-x";
import { QUICK_ACTIONS } from "./mockups-constants";
import { SkillsPicker } from "./skills-picker";
import type { MockupNote } from "./mockups-types";

interface MockupChangesProps {
  isPicking: boolean;
  onTogglePicking: () => void;
  notes: MockupNote[];
  onNoteText: (noteId: number, text: string) => void;
  onRemoveNote: (noteId: number) => void;
  change: string;
  onChange: (text: string) => void;
  runLabel: string | null;
  runState: string | null;
  isSending: boolean;
  onApply: () => void;
  onImplement: () => void;
  onVary: () => void;
  onOpenRun: (() => void) | null;
  frameLabel: string | null;
  skills: string[];
  onSkills: (skills: string[]) => void;
}

// The right column, like Agentation over the mockup: notes pinned on its elements, ready-made asks and a free text,
// sent as one change that the agent makes in the same file (the page reloads by itself as it writes).
export const MockupChanges = ({ isPicking, onTogglePicking, notes, onNoteText, onRemoveNote, change, onChange, runLabel, runState, isSending, onApply, onImplement, onVary, onOpenRun, frameLabel, skills, onSkills }: MockupChangesProps) => {
  const hasSomething = Boolean(change.trim()) || notes.some((note) => note.note.trim());
  const isWorking = runState === "working" || runState === "approval";
  const addQuick = (text: string) => onChange(change.includes(text) ? change : `${change.trim()}${change.trim() ? "\n" : ""}${text}`);

  return (
    <aside className="mk-changes" aria-label="Cambios al mockup">
      {runLabel ? (
        <button type="button" className="mk-run" data-state={runState ?? undefined} onClick={onOpenRun ?? undefined} disabled={!onOpenRun}>
          <i aria-hidden="true" />
          <span>{runLabel}</span>
        </button>
      ) : null}
      <section className="mk-card">
        <div className="mk-card-head">
          <h3>Notas sobre el mockup</h3>
          <button type="button" className="mk-pick" aria-pressed={isPicking} onClick={onTogglePicking}>
            <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
              <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z" />
              <circle cx="12" cy="9.5" r="2.5" />
            </svg>
            {isPicking ? "Eligiendo…" : "Comentar"}
          </button>
        </div>
        {notes.length ? (
          <ol className="mk-notes">
            {notes.map((note, index) => (
              <li key={note.id}>
                <b>{index + 1}</b>
                <div>
                  <span className="mk-note-where" title={note.selector}>
                    {note.frame ? `${note.frame} · ` : ""}
                    {note.text || note.selector}
                  </span>
                  <textarea rows={2} value={note.note} placeholder="Qué cambiar acá" autoFocus={!note.note} onChange={(event) => onNoteText(note.id, event.target.value)} />
                </div>
                <button type="button" className="mk-note-remove" aria-label={`Quitar la nota ${index + 1}`} onClick={() => onRemoveNote(note.id)}>
                  <CloseX />
                </button>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mk-hint">{isPicking ? "Haz clic en cualquier parte del mockup para dejar una nota ahí." : "Toca «Comentar» y haz clic sobre un elemento del mockup para pedir un cambio justo ahí."}</p>
        )}
      </section>
      <section className="mk-card">
        <h3>Pedir un cambio</h3>
        <div className="mk-quick">
          {QUICK_ACTIONS.map((action) => (
            <button key={action.id} type="button" aria-pressed={change.includes(action.text)} onClick={() => addQuick(action.text)}>
              {action.label}
            </button>
          ))}
        </div>
        <SkillsPicker value={skills} onChange={onSkills} />
        <textarea className="mk-change" rows={4} value={change} placeholder="Describe el cambio, o suma datos, estados, una sección…" onChange={(event) => onChange(event.target.value)} />
        <button type="button" className="mk-apply" disabled={!hasSomething || isSending || isWorking} onClick={onApply}>
          {isWorking ? "Mochi lo está editando…" : isSending ? "Enviando…" : "Aplicar al mockup"}
        </button>
        <p className="mk-hint">Se guarda una versión antes de cada cambio; ves la edición en vivo.</p>
      </section>
      <section className="mk-card mk-card-row">
        <button type="button" className="mk-secondary" onClick={onImplement}>
          Pasar a código{frameLabel ? ` · ${frameLabel}` : ""}
        </button>
        <button type="button" className="mk-secondary" disabled={!hasSomething} onClick={onVary}>
          Versión aparte
        </button>
      </section>
    </aside>
  );
};
