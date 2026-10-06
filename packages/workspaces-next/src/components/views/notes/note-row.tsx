import { type KeyboardEvent, memo, type MouseEvent, type ReactNode } from "react";
import { EDGE_COLOR_NAMES } from "@/components/edgenotes/edgenotes-constants";
import type { DoneNote, EdgeNote } from "@/components/edgenotes/edgenotes-types";
import { isNewNote } from "@/components/edgenotes/utils/is-new-note";
import { CheckIcon, PinIcon, RestoreIcon, SendIcon, TrashIcon, WorkingIcon } from "./notes-icons";
import type { NoteAction } from "./notes-types";
import { timeLabel } from "./utils/day-label";
import { firstLine, isWorkingNote, noteLabel } from "./utils/note-text";

interface NoteRowProps {
  note: EdgeNote | DoneNote;
  isDone: boolean;
  isSelected: boolean;
  color: string;
  onSelect: (id: string) => void;
  onAction: (action: NoteAction, id: string) => void;
}

interface RowActionProps {
  action: NoteAction;
  label: string;
  className?: string;
  noteId: string;
  onAction: (action: NoteAction, id: string) => void;
  children: ReactNode;
}

const RowAction = ({ action, label, className = "nv-icon", noteId, onAction, children }: RowActionProps) => (
  <button
    type="button"
    className={className}
    data-nv-act={action}
    title={label}
    aria-label={label}
    onClick={(event: MouseEvent) => {
      event.stopPropagation();
      onAction(action, noteId);
    }}
  >
    {children}
  </button>
);

const completedAtOf = (note: EdgeNote | DoneNote) => ("completedAt" in note ? note.completedAt : undefined);

export const NoteRow = memo(({ note, isDone, isSelected, color, onSelect, onAction }: NoteRowProps) => {
  const colorName = EDGE_COLOR_NAMES[note.color] ?? "Color";
  const bodyLine = note.title.trim() ? firstLine(note.body) : "";
  const isWorking = !isDone && isWorkingNote(note);
  const status = isDone ? `${colorName} · cumplida ${timeLabel(completedAtOf(note))}` : `${isWorking ? "En curso · " : ""}${colorName}${note.pinned ? " · Fijada" : ""}`;
  const sub = [status, bodyLine || (note.body.trim() ? "" : "Sin texto")].filter(Boolean).join(" · ");
  const workingLabel = isWorking ? "Quitar de en curso" : "Marcar en curso";
  const pinLabel = note.pinned ? "Soltar" : "Fijar";
  const actionProps = { noteId: note.id, onAction };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if ((event.key === "Enter" || event.key === " ") && event.target === event.currentTarget) {
      event.preventDefault();
      onSelect(note.id);
    }
  };

  return (
    <div
      className={["nv-row", isDone && "is-done", isWorking && "is-working"].filter(Boolean).join(" ")}
      role="button"
      tabIndex={0}
      data-nv-row={note.id}
      aria-selected={isSelected}
      style={{ "--c": color }}
      onClick={() => onSelect(note.id)}
      onKeyDown={onKeyDown}
    >
      <i className="nv-dot" />
      <div className="nv-row-text">
        <p className="nv-row-title">{noteLabel(note)}</p>
        <p className="nv-row-sub">{sub}</p>
      </div>
      <div className="nv-row-side">
        {isWorking ? <span className="nv-working" title="En curso" aria-label="En curso" /> : null}
        {!isDone && isNewNote(note) ? <span className="nv-new" title="Sin abrir" aria-label="Sin abrir" /> : null}
        {note.pinned && !isDone ? (
          <span className="nv-pinned">
            <PinIcon />
          </span>
        ) : null}
        <span className="nv-time">{timeLabel(isDone ? completedAtOf(note) : note.createdAt)}</span>
      </div>
      <div className="nv-row-actions">
        {isDone ? (
          <>
            <RowAction action="restore" label="Restaurar" {...actionProps}>
              <RestoreIcon />
            </RowAction>
            <RowAction action="forget" label="Borrar del historial" className="nv-icon is-danger" {...actionProps}>
              <TrashIcon />
            </RowAction>
          </>
        ) : (
          <>
            <RowAction action="working" label={workingLabel} className={isWorking ? "nv-icon is-on" : "nv-icon"} {...actionProps}>
              <WorkingIcon />
            </RowAction>
            <RowAction action="send" label="Enviar a una sesión" {...actionProps}>
              <SendIcon />
            </RowAction>
            <RowAction action="complete" label="Marcar como cumplida" {...actionProps}>
              <CheckIcon />
            </RowAction>
            <RowAction action="pin" label={pinLabel} className={note.pinned ? "nv-icon is-on" : "nv-icon"} {...actionProps}>
              <PinIcon />
            </RowAction>
            <RowAction action="remove" label="Olvidar nota" className="nv-icon is-danger" {...actionProps}>
              <TrashIcon />
            </RowAction>
          </>
        )}
      </div>
    </div>
  );
});
