import { type KeyboardEvent as ReactKeyboardEvent, useCallback, useEffect, useRef, useState } from "react";
import { completeNote, createNote, deleteNote, flushNotes, forgetDone, markNoteSeen, restoreNote, setSortMode, togglePin, updateNote } from "@/components/edgenotes/edgenotes-actions";
import { EDGE_COLOR_NAMES } from "@/components/edgenotes/edgenotes-constants";
import { edgeColorOf, edgePalette, useEdgeNotesStore, useSortedNotes } from "@/components/edgenotes/edgenotes-store";
import type { DoneNote, EdgeNote } from "@/components/edgenotes/edgenotes-types";
import { notify } from "@/components/notify/notify";
import { escapeHtml } from "@/components/thread/utils/escape-html";
import { NoteDetail } from "./note-detail";
import { NoteRow } from "./note-row";
import { NOTES_TABS, SAVE_HINT_MS } from "./notes-constants";
import { PlusIcon, SearchIcon } from "./notes-icons";
import type { NoteAction, NotesTab, SendTarget } from "./notes-types";
import { type PickedTarget, SendPicker } from "./send-picker";
import { useNoteTargets } from "./use-note-targets";
import { dayKey, dayLabel } from "./utils/day-label";
import { isWorkingNote, noteLabel, noteMessage } from "./utils/note-text";

interface NoteGroup {
  label: string;
  notes: (EdgeNote | DoneNote)[];
}

interface EmptyCopy {
  title: string;
  text: string;
}

const matchesFilter = (note: EdgeNote, color: number | null, query: string) => {
  if (color !== null && note.color !== color) return false;
  if (!query) return true;
  const haystack = `${note.title}\n${note.body}`.toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => haystack.includes(word));
};

const emptyCopy = (tab: NotesTab, isFiltered: boolean): EmptyCopy => {
  if (isFiltered) return { title: "Nada coincide", text: "Prueba con otra palabra o con «Todos los colores»." };
  if (tab === "done") return { title: "Aún no has cumplido ninguna nota", text: "Cuando marques una como cumplida queda aquí, con la hora en que la cerraste." };
  if (tab === "pinned") return { title: "No tienes notas fijadas", text: "Fija las que quieras arriba del borde y de esta lista." };
  if (tab === "working") return { title: "Nada en curso", text: "Marca en curso la nota en la que estás trabajando y la tienes a mano aquí." };
  return { title: "No tienes notas activas", text: "Escribe una con «Nueva nota» o con el + del borde." };
};

const groupByDay = (notes: (EdgeNote | DoneNote)[], isDone: boolean) => {
  const groups = new Map<string, NoteGroup>();
  for (const note of notes) {
    const at = isDone && "completedAt" in note ? note.completedAt : note.createdAt;
    const key = dayKey(at);
    const group = groups.get(key) ?? { label: dayLabel(at), notes: [] };
    group.notes.push(note);
    groups.set(key, group);
  }
  return [...groups.values()];
};

const isEditableTarget = (element: Element | null) => element instanceof HTMLElement && (element.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(element.tagName));

// Notas: the edge notes in a view of their own. A list on the left — Activas, En curso, Cumplidas and Fijadas, a
// filter per color with its name, grouped by day — and the note open on the right, edited in place, with how it looks
// on the edge. Everything goes through the EdgeNotes store, so the deck and this view never disagree.
export const NotesView = () => {
  const notes = useSortedNotes();
  const done = useEdgeNotesStore((state) => state.done);
  const settings = useEdgeNotesStore((state) => state.settings);
  const sortMode = useEdgeNotesStore((state) => state.sortMode);
  const [tab, setTab] = useState<NotesTab>("active");
  const [color, setColor] = useState<number | null>(null);
  const [searchText, setSearchText] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isSavedHintShown, setSavedHintShown] = useState(false);
  const [pickerNote, setPickerNote] = useState<EdgeNote | null>(null);
  const [pickerTargets, setPickerTargets] = useState<SendTarget[] | null>(null);
  const [pickerOpenCount, setPickerOpenCount] = useState(0);
  const saveHintTimer = useRef(0);
  const sectionRef = useRef<HTMLElement>(null);
  const { listTargets, sendNote } = useNoteTargets();

  const query = searchText.trim();
  const isDoneTab = tab === "done";
  const pool: (EdgeNote | DoneNote)[] = isDoneTab ? done : tab === "pinned" ? notes.filter((note) => note.pinned) : tab === "working" ? notes.filter(isWorkingNote) : notes;
  const visible = pool.filter((note) => matchesFilter(note, color, query));
  const findNote = (id: string | null) => (id === null ? null : ((isDoneTab ? done : notes).find((note) => note.id === id) ?? null));

  const resolvedId = findNote(selectedId) ? selectedId : (visible[0]?.id ?? null);
  if (resolvedId !== selectedId) setSelectedId(resolvedId);
  const selected = findNote(resolvedId);

  useEffect(() => {
    if (selected && !isDoneTab) markNoteSeen(selected.id);
  }, [selected, isDoneTab]);

  const closePicker = useCallback(() => setPickerNote(null), []);

  const openPicker = useCallback(
    async (note: EdgeNote) => {
      setPickerNote(note);
      setPickerOpenCount((current) => current + 1);
      setPickerTargets(null);
      setPickerTargets(await listTargets().catch(() => []));
    },
    [listTargets],
  );

  const pickTarget = async (target: PickedTarget) => {
    const note = pickerNote;
    closePicker();
    if (!note) return;
    try {
      flushNotes();
      const result = await sendNote({ workspaceId: target.workspaceId, sessionId: target.sessionId, text: noteMessage(note) });
      updateNote(note.id, { sentTo: { label: target.label, workspaceId: target.workspaceId, sessionId: target.sessionId, at: Date.now() } });
      notify({ id: `note-sent-${note.id}`, kind: "info", title: result === "queued" ? "Nota en cola" : "Nota enviada", body: escapeHtml(result === "queued" ? `${target.label} está trabajando: le llega cuando termine.` : target.label) });
    } catch (error) {
      notify({ id: `note-sent-${note.id}`, kind: "error", title: "No pude enviar la nota", body: escapeHtml(error instanceof Error ? error.message : String(error)) });
    }
  };

  const latest = useRef({ tab, visible, notes, done });
  latest.current = { tab, visible, notes, done };

  const runAction = useCallback(
    (action: NoteAction, id: string) => {
      const { tab: currentTab, visible: currentVisible, notes: currentNotes, done: currentDone } = latest.current;
      if (currentTab === "done") {
        const record = currentDone.find((entry) => entry.id === id);
        if (!record || (action !== "restore" && action !== "forget")) return;
        setSelectedId(null);
        if (action === "restore") restoreNote(record);
        else forgetDone(record);
        return;
      }
      const note = currentNotes.find((entry) => entry.id === id);
      if (!note) return;
      if (action === "send") return void openPicker(note);
      if (action === "complete") {
        setSelectedId(currentVisible[currentVisible.indexOf(note) + 1]?.id ?? null);
        const record = completeNote(id);
        notify({ id: `note-done-${id}`, kind: "info", title: "Nota cumplida", body: escapeHtml(noteLabel(note)), actions: record ? [{ label: "Deshacer", run: () => restoreNote(record) }] : [] });
      } else if (action === "working") {
        const isNowWorking = !isWorkingNote(note);
        updateNote(id, isNowWorking ? { status: "working", workingAt: Date.now() } : { status: null, workingAt: null });
        if (currentTab === "working" && !isNowWorking) setSelectedId(null);
      } else if (action === "pin") togglePin(id);
      else if (action === "remove") {
        setSelectedId(null);
        deleteNote(id);
        notify({ id: `note-removed-${id}`, kind: "info", title: "Nota olvidada", body: escapeHtml(noteLabel(note)) });
      }
    },
    [openPicker],
  );

  const selectNote = useCallback((id: string) => {
    flushNotes();
    setSelectedId(id);
  }, []);

  const pickTab = (next: NotesTab) => {
    setTab(next);
    setColor(null);
    setSelectedId(null);
  };

  const createNew = () => {
    setTab("active");
    setColor(null);
    setSearchText("");
    setSelectedId(createNote().id);
    requestAnimationFrame(() => sectionRef.current?.querySelector<HTMLInputElement>("[data-nv-title]")?.focus());
  };

  const editSelected = (field: "title" | "body", value: string) => {
    if (!selected || isDoneTab) return;
    updateNote(selected.id, { [field]: value });
    setSavedHintShown(true);
    window.clearTimeout(saveHintTimer.current);
    saveHintTimer.current = window.setTimeout(() => setSavedHintShown(false), SAVE_HINT_MS);
  };

  useEffect(() => () => window.clearTimeout(saveHintTimer.current), []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") return closePicker();
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey || isEditableTarget(document.activeElement)) return;
      event.preventDefault();
      sectionRef.current?.querySelector<HTMLInputElement>("[data-nv-search]")?.focus();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [closePicker]);

  const onSectionKeyDown = (event: ReactKeyboardEvent) => {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter" && resolvedId && !isDoneTab) {
      event.preventDefault();
      runAction("complete", resolvedId);
    }
  };

  const tabCounts: Record<NotesTab, number> = { active: notes.length, working: notes.filter(isWorkingNote).length, done: done.length, pinned: notes.filter((note) => note.pinned).length };
  const perColor = new Map<number, number>();
  for (const note of pool) perColor.set(note.color, (perColor.get(note.color) ?? 0) + 1);
  const palette = edgePalette(settings);
  const isFiltered = Boolean(query) || color !== null;
  const empty = emptyCopy(tab, isFiltered);

  return (
    <section className="notes-view" id="notes-view" ref={sectionRef} onKeyDown={onSectionKeyDown}>
      <header className="nv-head">
        <div className="nv-title">
          <h1>Notas</h1>
          <span className="nv-count" data-nv-count="">
            {`${notes.length} ${notes.length === 1 ? "activa" : "activas"} · ${done.length} ${done.length === 1 ? "cumplida" : "cumplidas"}`}
          </span>
        </div>
        <label className="nv-search">
          <SearchIcon />
          <input
            data-nv-search=""
            placeholder="Buscar por título o texto"
            autoComplete="off"
            spellCheck={false}
            value={searchText}
            onChange={(event) => {
              setSearchText(event.target.value);
              setSelectedId(null);
            }}
          />
          <kbd>/</kbd>
        </label>
        <div className="nv-seg" role="group" aria-label="Orden">
          <button type="button" data-nv-sort="manual" aria-pressed={sortMode === "manual"} onClick={() => setSortMode("manual")}>
            Manual
          </button>
          <button type="button" data-nv-sort="recent" aria-pressed={sortMode === "recent"} onClick={() => setSortMode("recent")}>
            Por fecha
          </button>
        </div>
        <button type="button" className="nv-btn" data-nv-new="" onClick={createNew}>
          <PlusIcon />
          Nueva nota
        </button>
      </header>
      <div className="nv-body">
        <section className="nv-list" aria-label="Lista de notas">
          <div className="nv-tabs" role="tablist" data-nv-tabs="">
            {NOTES_TABS.map((entry) => (
              <button key={entry.id} type="button" role="tab" className="nv-tab" data-nv-tab={entry.id} aria-selected={entry.id === tab} onClick={() => pickTab(entry.id)}>
                {entry.label}
                <em>{tabCounts[entry.id]}</em>
              </button>
            ))}
          </div>
          <div className="nv-chips" data-nv-chips="">
            <button
              type="button"
              className="nv-chip"
              data-nv-color=""
              aria-pressed={color === null}
              onClick={() => {
                setColor(null);
                setSelectedId(null);
              }}
            >
              Todos los colores
            </button>
            {[...perColor.entries()]
              .sort((first, second) => first[0] - second[0])
              .map(([colorIndex, count]) => (
                <button
                  key={colorIndex}
                  type="button"
                  className="nv-chip"
                  data-nv-color={colorIndex}
                  aria-pressed={color === colorIndex}
                  style={{ "--c": palette[colorIndex] ?? palette[0] }}
                  onClick={() => {
                    setColor(colorIndex);
                    setSelectedId(null);
                  }}
                >
                  <i />
                  {EDGE_COLOR_NAMES[colorIndex] ?? "Color"}
                  <span>{count}</span>
                </button>
              ))}
          </div>
          <div className="nv-rows" data-nv-rows="">
            {visible.length ? (
              groupByDay(visible, isDoneTab).map((group) => [
                <div key={`group-${group.label}`} className="nv-group">
                  <span>{group.label}</span>
                  <span>{group.notes.length}</span>
                </div>,
                ...group.notes.map((note) => (
                  <NoteRow key={note.id} note={note} isDone={isDoneTab} isSelected={note.id === resolvedId} color={edgeColorOf(note, settings)} onSelect={selectNote} onAction={runAction} />
                )),
              ])
            ) : (
              <>
                <div className="nv-empty">
                  <i className="nv-dot" />
                  <div>
                    <p className="nv-row-title">{empty.title}</p>
                    <p className="nv-row-sub">{empty.text}</p>
                  </div>
                </div>
                <div className="nv-ghost">
                  <i />
                  <span />
                </div>
                <div className="nv-ghost">
                  <i />
                  <span />
                </div>
                {isDoneTab && !isFiltered ? (
                  <button type="button" className="nv-btn is-ghost" data-nv-tab="active" onClick={() => pickTab("active")}>
                    Ver activas
                  </button>
                ) : null}
              </>
            )}
          </div>
        </section>
        <section className="nv-detail" data-nv-detail="" aria-label="Nota abierta">
          <NoteDetail
            note={selected}
            isDone={isDoneTab}
            hasVisible={visible.length > 0}
            isSavedHintShown={isSavedHintShown}
            onAction={runAction}
            onSwatch={(colorIndex) => selected && updateNote(selected.id, { color: colorIndex })}
            onEdit={editSelected}
            onImages={(noteId, images) => {
              updateNote(noteId, { images });
              flushNotes();
            }}
            onEditEnd={flushNotes}
          />
        </section>
      </div>
      <SendPicker openCount={pickerOpenCount} noteLabel={pickerNote ? noteLabel(pickerNote) : null} targets={pickerTargets} onClose={closePicker} onPick={(target) => void pickTarget(target)} />
    </section>
  );
};
