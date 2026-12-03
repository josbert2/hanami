import { useState, type ReactNode } from "react";
import { QUICK_ACTIONS } from "./constants";
import { ModelPicker, type ModelChoice } from "./model-picker";
import { ModePicker } from "./mode-picker";
import { SkillsPicker } from "./SkillsPicker";
import { AgentsPicker } from "./agents-picker";
import type { WorkspaceStyle } from "./style-packs";
import { PalettePicker, SuperpowersPicker } from "./style-pickers";
import type { ImagePayload, MockupNote } from "./types";
import { AttachButton, ImageStrip } from "./image-attach";
import { useImageAttachments } from "./use-image-attachments";

interface ComposeProps {
  notes: MockupNote[];
  isPicking: boolean;
  onTogglePicking: () => void;
  onNoteText: (noteId: number, text: string) => void;
  onRemoveNote: (noteId: number) => void;
  change: string;
  onChange: (text: string) => void;
  style: WorkspaceStyle;
  projectStyle: WorkspaceStyle;
  onStyle: (style: WorkspaceStyle) => void;
  skills: string[];
  onSkills: (skills: string[]) => void;
  agents: string[];
  onAgents: (agentIds: string[]) => void;
  choice: ModelChoice;
  runLabel: string | null;
  runState: string | null;
  onOpenRun: (() => void) | null;
  isSending: boolean;
  onApply: (images: ImagePayload[]) => void;
  onImplement: () => void;
  onVary: (images: ImagePayload[]) => void;
  frameLabel: string | null;
  onClearFrame: () => void;
  sendSlot?: ReactNode;
}

const VISIBLE_CHIPS = 3;

const SendIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
    <path d="M12 19V5M5 12l7-7 7 7" />
  </svg>
);

// The floating composer, like a chat: notes pinned on the mockup, a few ready-made asks and the text, sent as one
// change the agent makes in the same file. Enter sends, Shift+Enter breaks the line.
export const Compose = ({ notes, isPicking, onTogglePicking, onNoteText, onRemoveNote, change, onChange, style, projectStyle, onStyle, skills, onSkills, agents, onAgents, choice, runLabel, runState, onOpenRun, isSending, onApply, onImplement, onVary, frameLabel, onClearFrame, sendSlot }: ComposeProps) => {
  const [isAllChips, setIsAllChips] = useState(false);
  const [attachNotice, setAttachNotice] = useState("");
  const attachments = useImageAttachments(setAttachNotice);
  const isWorking = runState === "working" || runState === "approval";
  const hasSomething = Boolean(change.trim()) || notes.some((note) => note.note.trim()) || attachments.images.length > 0;
  const apply = () => {
    onApply(attachments.payload());
    attachments.clear();
  };
  const vary = () => {
    onVary(attachments.payload());
    attachments.clear();
  };
  const canSend = hasSomething && !isSending && !isWorking;
  const chips = isAllChips ? QUICK_ACTIONS : QUICK_ACTIONS.slice(0, VISIBLE_CHIPS);
  const addQuick = (text: string) => onChange(change.includes(text) ? change.replace(text, "").replace(/\n{2,}/g, "\n").trim() : `${change.trim()}${change.trim() ? "\n" : ""}${text}`);

  return (
    <section className="float compose" aria-label="Pedir un cambio">
      <div className="compose-head">
        <b>Pedir un cambio</b>
        {runLabel ? (
          <button type="button" className="run-pill" data-state={runState ?? undefined} onClick={onOpenRun ?? undefined} disabled={!onOpenRun}>
            <i aria-hidden="true" />
            <span>{runLabel}</span>
          </button>
        ) : null}
      </div>
      <div className="compose-target" data-scoped={Boolean(frameLabel) || undefined}>
        <span className="eyebrow">Cambiar en</span>
        {frameLabel ? (
          <span className="target-chip">
            <span>{frameLabel}</span>
            <button type="button" aria-label="Aplicar a todo el mockup" title="Aplicar a todo el mockup" onClick={onClearFrame}>
              ×
            </button>
          </span>
        ) : (
          <span className="target-all">Todo el mockup · selecciona una variante para cambiar solo esa</span>
        )}
      </div>
      {notes.length ? (
        <ol className="notes">
          {notes.map((note, index) => (
            <li key={note.id}>
              <b>{index + 1}</b>
              <div>
                <span title={note.selector}>{note.frame ? `${note.frame} · ${note.text || note.selector}` : note.text || note.selector}</span>
                <input value={note.note} placeholder="Qué cambiar aquí" aria-label={`Nota ${index + 1}`} autoFocus={!note.note} onChange={(event) => onNoteText(note.id, event.target.value)} />
              </div>
              <button type="button" className="note-remove" aria-label={`Quitar la nota ${index + 1}`} onClick={() => onRemoveNote(note.id)}>
                ×
              </button>
            </li>
          ))}
        </ol>
      ) : null}
      <div className="chips" role="group" aria-label="Pedidos rápidos">
        {chips.map((action) => (
          <button key={action.id} type="button" aria-pressed={change.includes(action.text)} onClick={() => addQuick(action.text)}>
            {action.label}
          </button>
        ))}
        {QUICK_ACTIONS.length > VISIBLE_CHIPS ? (
          <button type="button" className="chips-more" aria-expanded={isAllChips} aria-label={isAllChips ? "Ver menos pedidos" : `Ver ${QUICK_ACTIONS.length - VISIBLE_CHIPS} pedidos más`} onClick={() => setIsAllChips((value) => !value)}>
            {isAllChips ? "Menos" : `+${QUICK_ACTIONS.length - VISIBLE_CHIPS}`}
          </button>
        ) : null}
      </div>
      <ImageStrip images={attachments.images} onRemove={attachments.remove} />
      {attachNotice ? (
        <p className="msg-warn" role="alert">
          {attachNotice}
        </p>
      ) : null}
      <div className="field" data-dropping={attachments.isDropping || undefined} {...attachments.dropProps}>
        <AttachButton
          count={attachments.images.length}
          onFiles={(files) => {
            setAttachNotice("");
            void attachments.add(files);
          }}
        />
        <textarea
          onPaste={attachments.onPaste}
          rows={2}
          value={change}
          aria-label="Cambio a pedir"
          placeholder={isPicking ? "Toca un elemento del mockup para dejar una nota…" : "Describe el cambio o toca «Nota» y marca un elemento"}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && canSend) {
              event.preventDefault();
              apply();
            }
          }}
        />
        <button type="button" className="send" aria-label="Aplicar al mockup" disabled={!canSend} onClick={apply}>
          <SendIcon />
        </button>
      </div>
      <div className="compose-skills">
        <span className="eyebrow">Paleta</span>
        <PalettePicker value={style.palette} projectId={projectStyle.palette} onChange={(palette) => onStyle({ ...style, palette })} side="top" />
      </div>
      <div className="compose-skills">
        <span className="eyebrow">Superpowers</span>
        <SuperpowersPicker value={style.superpowers} projectIds={projectStyle.superpowers} onChange={(superpowers) => onStyle({ ...style, superpowers })} side="top" />
      </div>
      <div className="compose-skills">
        <span className="eyebrow">Skills</span>
        <SkillsPicker value={skills} onChange={onSkills} side="top" />
      </div>
      <div className="compose-skills">
        <span className="eyebrow">Agentes</span>
        <AgentsPicker value={agents} onChange={onAgents} side="top" />
      </div>
      <div className="compose-foot">
        <div className="compose-settings">
          <ModelPicker choice={choice} side="top" />
          <ModePicker choice={choice} side="top" />
          <span className="compose-gap" />
          <button type="button" className="ghost" aria-pressed={isPicking} onClick={onTogglePicking}>
            {isPicking ? "Eligiendo…" : "Nota"}
            {notes.length ? <em>{notes.length}</em> : null}
          </button>
        </div>
        <div className="compose-actions">
          {sendSlot}
          <button type="button" className="ghost" disabled={!hasSomething} onClick={vary} title="Hacer el cambio en una versión aparte">
            Aparte
          </button>
          <button type="button" className="ghost" onClick={onImplement} title={frameLabel ? `Pasar a código la ${frameLabel}` : "Pasar a código"}>
            A código
          </button>
        </div>
      </div>
    </section>
  );
};
