import { EDGE_COLOR_NAMES } from "@/components/edgenotes/edgenotes-constants";
import { edgeColorOf, edgePalette, useEdgeNotesStore, useSortedNotes } from "@/components/edgenotes/edgenotes-store";
import type { DoneNote, EdgeNote, NoteImage } from "@/components/edgenotes/edgenotes-types";
import { notify } from "@/components/notify/notify";
import { NoteImages, uploadNoteImage } from "./note-images";
import { EDGE_PREVIEW_BODY_CHARS, EDGE_PREVIEW_NEIGHBORS, EDGE_PREVIEW_STEP_PX, EDGE_PREVIEW_TAB_CHARS, EDGE_PREVIEW_TOP_PX, EDITED_AFTER_MS } from "./notes-constants";
import { CalendarIcon, CheckIcon, ClockIcon, PinIcon, RestoreIcon, SendIcon, TrashIcon, WorkingIcon } from "./notes-icons";
import type { NoteAction } from "./notes-types";
import { whenLong } from "./utils/day-label";
import { isWorkingNote, noteLabel } from "./utils/note-text";

interface NoteDetailProps {
  note: EdgeNote | DoneNote | null;
  isDone: boolean;
  hasVisible: boolean;
  isSavedHintShown: boolean;
  onAction: (action: NoteAction, id: string) => void;
  onSwatch: (color: number) => void;
  onEdit: (field: "title" | "body", value: string) => void;
  onImages: (noteId: string, images: NoteImage[]) => void;
  onEditEnd: () => void;
}

interface EdgePreviewProps {
  note: EdgeNote;
}

const EdgePreview = ({ note }: EdgePreviewProps) => {
  const settings = useEdgeNotesStore((state) => state.settings);
  const neighbors = useSortedNotes()
    .filter((candidate) => candidate.id !== note.id)
    .slice(0, EDGE_PREVIEW_NEIGHBORS);
  return (
    <div className="nv-edge">
      <small>Así se ve en el borde</small>
      <div className="nv-edge-stage">
        {[note, ...neighbors].map((entry, index) => (
          <div key={entry.id} className="nv-edge-tab" style={{ "--c": edgeColorOf(entry, settings), top: `${EDGE_PREVIEW_TOP_PX + index * EDGE_PREVIEW_STEP_PX}px` }}>
            {noteLabel(entry).slice(0, EDGE_PREVIEW_TAB_CHARS)}
          </div>
        ))}
        <div className="nv-edge-card" style={{ "--c": edgeColorOf(note, settings) }}>
          <b data-nv-edge-title="">{note.title.trim() || "Sin título"}</b>
          <span data-nv-edge-body="">{note.body.trim().slice(0, EDGE_PREVIEW_BODY_CHARS)}</span>
        </div>
      </div>
    </div>
  );
};

const completedAtOf = (note: EdgeNote | DoneNote) => ("completedAt" in note ? note.completedAt : undefined);

// Pasted or dropped images go up and are added to what the note has by then (another upload may have finished first).
const addImageFiles = async (noteId: string, files: File[], onImages: NoteDetailProps["onImages"]) => {
  const picked = files.filter((file) => file.type.startsWith("image/"));
  if (!picked.length) return false;
  const done = await Promise.allSettled(picked.map(uploadNoteImage));
  const added = done.flatMap((result) => (result.status === "fulfilled" ? [result.value] : []));
  if (added.length < picked.length) notify({ kind: "error", title: "No pude subir una imagen", body: "Revisa que Workspaces esté levantado y prueba otra vez." });
  const current = [...useEdgeNotesStore.getState().notes].find((candidate) => candidate.id === noteId)?.images ?? [];
  if (added.length) onImages(noteId, [...current, ...added]);
  return true;
};

export const NoteDetail = ({ note, isDone, hasVisible, isSavedHintShown, onAction, onSwatch, onEdit, onImages, onEditEnd }: NoteDetailProps) => {
  const settings = useEdgeNotesStore((state) => state.settings);
  if (!note) {
    return (
      <div key="empty" className="nv-sheet is-empty">
        <div className="nv-sheet-main">
          <div>
            <div className="nv-ph-title" />
            <div className="nv-ph-line" />
            <div className="nv-ph-line is-short" />
            <p className="nv-ph-hint">{hasVisible ? "Elige una nota de la lista para abrirla aquí." : "Aquí se abre la nota que elijas."}</p>
          </div>
        </div>
      </div>
    );
  }
  const isWorking = isWorkingNote(note);
  const wasEdited = Boolean(note.updatedAt && note.updatedAt - (note.createdAt ?? 0) > EDITED_AFTER_MS);
  const act = (action: NoteAction) => () => onAction(action, note.id);
  return (
    <div key="note" className="nv-sheet" style={{ "--c": edgeColorOf(note, settings) }}>
      <div className="nv-sheet-top">
        <div className="nv-swatches" role="radiogroup" aria-label="Color">
          {edgePalette(settings).map((swatch, index) => (
            <button
              key={swatch}
              type="button"
              role="radio"
              className="nv-swatch"
              data-nv-swatch={index}
              aria-checked={note.color === index}
              aria-label={EDGE_COLOR_NAMES[index]}
              style={{ "--c": swatch }}
              disabled={isDone}
              onClick={() => onSwatch(index)}
            />
          ))}
        </div>
        <span className="nv-color-name" data-nv-color-name="">
          {EDGE_COLOR_NAMES[note.color] ?? "Color"}
        </span>
        <span className="nv-saved" data-nv-saved="" hidden={!isSavedHintShown}>
          <CheckIcon />
          Cambios guardados
        </span>
      </div>
      <div className="nv-sheet-main">
        <div
          className="nv-editor"
          onPaste={(event) => {
            if (isDone) return;
            const files = [...event.clipboardData.files];
            if (files.some((file) => file.type.startsWith("image/"))) {
              event.preventDefault();
              void addImageFiles(note.id, files, onImages);
            }
          }}
          onDragOver={(event) => {
            if (!isDone && [...event.dataTransfer.items].some((item) => item.type.startsWith("image/"))) event.preventDefault();
          }}
          onDrop={(event) => {
            if (isDone) return;
            const files = [...event.dataTransfer.files];
            if (!files.some((file) => file.type.startsWith("image/"))) return;
            event.preventDefault();
            void addImageFiles(note.id, files, onImages);
          }}
        >
          <input className="nv-edit-title" data-nv-title="" placeholder="Título" value={note.title} readOnly={isDone} onChange={(event) => onEdit("title", event.target.value)} onBlur={onEditEnd} />
          <textarea className="nv-edit-body" data-nv-text="" placeholder="Escribe…" spellCheck={false} readOnly={isDone} value={note.body} onChange={(event) => onEdit("body", event.target.value)} onBlur={onEditEnd} />
          <NoteImages note={note} isDone={isDone} onChange={(images) => onImages(note.id, images)} />
          <div className="nv-meta">
            <span>
              <CalendarIcon />
              Creada {whenLong(note.createdAt)}
            </span>
            {note.sentTo ? (
              <span className="nv-meta-sent">
                <SendIcon />
                Enviada a {note.sentTo.label} · {whenLong(note.sentTo.at)}
              </span>
            ) : null}
            {!isDone && isWorking ? (
              <span className="nv-meta-working">
                <WorkingIcon />
                En curso desde {whenLong(note.workingAt)}
              </span>
            ) : null}
            {isDone ? (
              <span>
                <CheckIcon />
                Cumplida {whenLong(completedAtOf(note))}
              </span>
            ) : (
              <span data-nv-edited="">
                <ClockIcon />
                {wasEdited ? `Editada ${whenLong(note.updatedAt)}` : "Sin cambios desde que la creaste"}
              </span>
            )}
          </div>
        </div>
        {isDone ? null : <EdgePreview note={note} />}
      </div>
      <div className="nv-sheet-foot">
        {isDone ? (
          <>
            <button type="button" className="nv-btn is-primary" data-nv-act="restore" onClick={act("restore")}>
              <RestoreIcon />
              Restaurar
            </button>
            <span className="nv-grow" />
            <button type="button" className="nv-btn is-danger" data-nv-act="forget" onClick={act("forget")}>
              <TrashIcon />
              Borrar del historial
            </button>
          </>
        ) : (
          <>
            <button type="button" className={isWorking ? "nv-btn is-on" : "nv-btn is-ghost"} data-nv-act="working" onClick={act("working")}>
              <WorkingIcon />
              {isWorking ? "Quitar de en curso" : "Marcar en curso"}
            </button>
            <button type="button" className="nv-btn is-ghost" data-nv-act="send" onClick={act("send")}>
              <SendIcon />
              Enviar a sesión
            </button>
            <button type="button" className="nv-btn is-primary" data-nv-act="complete" onClick={act("complete")}>
              <CheckIcon />
              Marcar como cumplida <kbd>Ctrl ↵</kbd>
            </button>
            <button type="button" className="nv-btn is-ghost" data-nv-act="pin" onClick={act("pin")}>
              <PinIcon />
              {note.pinned ? "Soltar" : "Fijar"}
            </button>
            <span className="nv-grow" />
            <button type="button" className="nv-btn is-danger" data-nv-act="remove" onClick={act("remove")}>
              <TrashIcon />
              Olvidar nota
            </button>
          </>
        )}
      </div>
    </div>
  );
};
