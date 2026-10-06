import { type CSSProperties, type MouseEvent, type Ref, useRef } from "react";
import { closeContextMenu, completeNote, deleteNote, openNote, setNoteColor, togglePin } from "./edgenotes-actions";
import { edgePalette, useEdgeNotesStore } from "./edgenotes-store";

interface ContextItemProps {
  label: string;
  isDanger?: boolean;
  onPick: () => void;
}

const ContextItem = ({ label, isDanger = false, onPick }: ContextItemProps) => (
  <button
    type="button"
    className={isDanger ? "en-ctx-item danger" : "en-ctx-item"}
    onClick={(event: MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();
      closeContextMenu();
      onPick();
    }}
  >
    {label}
  </button>
);

interface EdgeContextMenuProps {
  ref: Ref<HTMLDivElement>;
}

// Right click on a tab to manage it without opening it. Closed, it keeps where it was, like the legacy menu.

export const EdgeContextMenu = ({ ref }: EdgeContextMenuProps) => {
  const contextMenu = useEdgeNotesStore((state) => state.contextMenu);
  const settings = useEdgeNotesStore((state) => state.settings);
  const note = useEdgeNotesStore((state) => (state.contextMenu ? state.notes.find((candidate) => candidate.id === state.contextMenu?.noteId) : undefined));
  const lastPosition = useRef<CSSProperties | undefined>(undefined);
  if (contextMenu) lastPosition.current = { left: `${contextMenu.left}px`, top: `${contextMenu.top}px` };
  return (
    <div ref={ref} className="en-ctx" hidden={!contextMenu || !note} data-side={settings.side} style={lastPosition.current}>
      {contextMenu && note ? (
        <>
          <ContextItem label="Editar" onPick={() => openNote(note.id)} />
          <ContextItem label={note.pinned ? "Soltar" : "Fijar arriba"} onPick={() => togglePin(note.id)} />
          <div className="en-ctx-colors">
            {edgePalette(settings).map((color, index) => (
              <button
                key={color}
                type="button"
                style={{ background: color }}
                aria-label={`Color ${index + 1}`}
                aria-pressed={note.color === index}
                onClick={(event) => {
                  event.stopPropagation();
                  setNoteColor(note.id, index);
                  closeContextMenu();
                }}
              />
            ))}
          </div>
          <div className="en-ctx-sep" />
          <ContextItem label="Marcar cumplida" onPick={() => completeNote(note.id)} />
          <ContextItem label="Eliminar" isDanger onPick={() => deleteNote(note.id)} />
        </>
      ) : null}
    </div>
  );
};
