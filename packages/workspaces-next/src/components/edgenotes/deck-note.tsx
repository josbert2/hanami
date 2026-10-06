import { memo, type MouseEvent } from "react";
import { completeNote, updateNote } from "./edgenotes-actions";
import type { EdgeNote } from "./edgenotes-types";
import { isNewNote } from "./utils/is-new-note";

interface DeckNoteProps {
  note: EdgeNote;
  index: number;
  total: number;
  color: string;
  isOpen: boolean;
  isHovered: boolean;
  isDragging: boolean;
}

const deckPosition = (index: number, total: number) => {
  const middle = (total - 1) / 2;
  return middle === 0 ? 0 : (index - middle) / middle;
};

const noteClassName = (note: EdgeNote, isOpen: boolean, isHovered: boolean, isDragging: boolean) =>
  ["en-note", isOpen && "open", note.pinned && "pinned", isNewNote(note) && "is-new", note.status === "working" && "is-working", isHovered && "hovered", isDragging && "dragging"].filter(Boolean).join(" ");

export const DeckNote = memo(({ note, index, total, color, isOpen, isHovered, isDragging }: DeckNoteProps) => {
  // Handled on mousedown, before the deck reads it as a drag or an open.
  const complete = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    completeNote(note.id);
  };
  return (
    <div className={noteClassName(note, isOpen, isHovered, isDragging)} data-id={note.id} style={{ "--i": String(index), "--pos": String(deckPosition(index, total)), "--color": color }}>
      <div className="en-band">
        <span>{note.title.trim() || "sin título"}</span>
      </div>
      <div className="en-content">
        <input className="en-title" placeholder="Título" value={note.title} onChange={(event) => updateNote(note.id, { title: event.target.value })} />
        <textarea className="en-body" placeholder="Escribe…" spellCheck={false} value={note.body} onChange={(event) => updateNote(note.id, { body: event.target.value })} />
        <button type="button" className="en-done" title="Marcar cumplida" aria-label="Marcar cumplida" onMouseDown={complete}>
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="m5 12.5 4.5 4.5L19 7.5" />
          </svg>
        </button>
      </div>
    </div>
  );
});
