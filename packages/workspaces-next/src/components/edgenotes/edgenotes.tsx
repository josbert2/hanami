import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { useGoToView } from "@/hooks/use-go-to-view";
import { DeckNote } from "./deck-note";
import { EdgeContextMenu } from "./edge-context-menu";
import { EdgeToast } from "./edge-toast";
import { addNoteFromDeck, collapseDeck, registerDeck, toggleSortMode } from "./edgenotes-actions";
import { DEFAULT_DECK_METRICS, DOCK_MAX_PX, DOCK_PULL_FACTOR, DOCK_PULL_MAX_PX, DOCK_SPREAD_PITCHES, FLIP_MIN_DELTA_PX, VIEWPORT_MARGIN_PX } from "./edgenotes-constants";
import { edgeColorOf, useEdgeNotesStore, useSortedNotes } from "./edgenotes-store";
import type { DeckMetrics, EdgeNote } from "./edgenotes-types";
import { type DeckElements, type DeckPointerState, useDeckPointer } from "./use-deck-pointer";

interface EdgeNotesProps {
  onHistory?: () => void;
}

interface FrozenDeckOrder {
  signature: string;
  ids: string[];
}

const readMetrics = (rail: HTMLElement): DeckMetrics => {
  const styles = getComputedStyle(rail);
  const pixels = (name: string) => parseFloat(styles.getPropertyValue(name)) || 0;
  return { tabWidth: pixels("--tab-w"), tabHeight: pixels("--tab-h"), gap: pixels("--gap"), cardHeight: pixels("--card-h") };
};

const fannedDeckHeight = (count: number, metrics: DeckMetrics) => (count ? count * metrics.tabHeight + (count - 1) * metrics.gap : 0);

// While a note is open its text changes on every key; in "recent" order that would move the open card under the
// cursor, so the deck keeps the order it had until something other than the text changes.
const useDeckOrder = (isExpanded: boolean) => {
  const sorted = useSortedNotes();
  const signature = useEdgeNotesStore((state) => `${state.sortMode}|${state.notes.map((note) => `${note.id}:${note.pinned ? 1 : 0}`).join(",")}`);
  const frozen = useRef<FrozenDeckOrder | null>(null);
  const byId = new Map(sorted.map((note) => [note.id, note]));
  const ordered = isExpanded && frozen.current?.signature === signature ? frozen.current.ids.flatMap((id) => byId.get(id) ?? []) : sorted;
  useEffect(() => {
    frozen.current = isExpanded ? { signature, ids: ordered.map((note) => note.id) } : null;
  });
  return ordered;
};

// Notas del borde: sticky notes anchored to the window edge in three states — collapsed (colored dashes in a dark
// capsule), fanned (tabs with their vertical label, opened by bringing the cursor to the edge) and expanded (the note
// open and editable). Same geometry and motion as the legacy deck.
export const EdgeNotes = ({ onHistory }: EdgeNotesProps) => {
  const goToView = useGoToView();
  const settings = useEdgeNotesStore((state) => state.settings);
  const deckState = useEdgeNotesStore((state) => state.deckState);
  const openId = useEdgeNotesStore((state) => state.openId);
  const focusField = useEdgeNotesStore((state) => state.focusField);
  const hoveredIndex = useEdgeNotesStore((state) => state.hoveredIndex);
  const draggingIndex = useEdgeNotesStore((state) => state.draggingIndex);
  const isStaggered = useEdgeNotesStore((state) => state.isStaggered);
  const sortMode = useEdgeNotesStore((state) => state.sortMode);
  const ordered = useDeckOrder(deckState === "expanded");

  const railRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const contextMenuRef = useRef<HTMLDivElement>(null);
  const toastRef = useRef<HTMLDivElement>(null);
  const elements = useRef<DeckElements>({ rail: railRef, list: listRef, contextMenu: contextMenuRef, toast: toastRef }).current;
  const pointer = useRef<DeckPointerState>({ metrics: DEFAULT_DECK_METRICS, ordered, lastCursorY: 0 });
  const [metrics, setMetrics] = useState(DEFAULT_DECK_METRICS);
  const [viewportHeight, setViewportHeight] = useState(window.innerHeight);
  const [scrollOffset, setScrollOffset] = useState(0);

  const maxScrollNow = Math.max(0, fannedDeckHeight(ordered.length, metrics) - (viewportHeight - VIEWPORT_MARGIN_PX));
  const scroll = Math.min(0, Math.max(-maxScrollNow, scrollOffset));
  pointer.current.ordered = ordered;
  pointer.current.metrics = metrics;

  const maxScroll = useCallback(() => {
    const { metrics: current, ordered: notes } = pointer.current;
    return Math.max(0, fannedDeckHeight(notes.length, current) - (window.innerHeight - VIEWPORT_MARGIN_PX));
  }, []);
  const onWheelScroll = useCallback((deltaY: number) => setScrollOffset((current) => Math.min(0, Math.max(-maxScroll(), current - deltaY))), [maxScroll]);

  // Dock effect (like macOS): every tab sticks out by how close it is to the cursor, smoothly (a bell curve over the
  // distance), and leans a little toward it. The one under the cursor opens as the card.
  const applyHoverAnchor = useCallback((index: number | null, cursorY = pointer.current.lastCursorY) => {
    const list = listRef.current;
    if (!list) return;
    const { metrics: current } = pointer.current;
    const box = list.getBoundingClientRect();
    const pitch = current.tabHeight + current.gap;
    const isTracking = index !== null || useEdgeNotesStore.getState().deckState === "fanned";
    list.querySelectorAll<HTMLElement>(".en-note").forEach((element, position) => {
      const center = box.top + position * pitch + current.tabHeight / 2;
      const distance = Math.abs(cursorY - center) / pitch;
      const pull = isTracking ? Math.max(-DOCK_PULL_MAX_PX, Math.min(DOCK_PULL_MAX_PX, (cursorY - center) * DOCK_PULL_FACTOR * Math.exp(-distance))) : 0;
      const magnify = isTracking && position !== index ? DOCK_MAX_PX * Math.exp(-((distance / DOCK_SPREAD_PITCHES) ** 2)) : 0;
      element.style.setProperty("--rel", index === null ? "0" : String(position - index));
      element.style.setProperty("--mag", `${magnify.toFixed(1)}px`);
      element.style.setProperty("--pull", `${pull.toFixed(1)}px`);
    });
  }, []);

  // FLIP: remember where each note was, reorder, and let each glide from its old place.
  const animateReorder = useCallback((mutate: () => void) => {
    const noteElements = () => [...(listRef.current?.querySelectorAll<HTMLElement>(".en-note") ?? [])];
    const before = new Map(noteElements().map((element) => [element.dataset.id, element.getBoundingClientRect().top]));
    flushSync(mutate);
    for (const element of noteElements()) {
      const previous = before.get(element.dataset.id);
      if (previous === undefined) continue;
      const delta = previous - element.getBoundingClientRect().top;
      if (Math.abs(delta) < FLIP_MIN_DELTA_PX) continue;
      element.style.transition = "none";
      element.style.transform = `translateY(${delta}px)`;
      requestAnimationFrame(() => {
        element.style.transition = "";
        element.style.transform = "";
      });
    }
  }, []);

  useEffect(() => registerDeck({ animateReorder, applyHoverAnchor }), [animateReorder, applyHoverAnchor]);
  useDeckPointer({ elements, pointer, applyHoverAnchor, onWheelScroll, maxScroll });

  useLayoutEffect(() => {
    if (railRef.current) setMetrics(readMetrics(railRef.current));
  }, [settings]);

  useEffect(() => {
    const onResize = () => setViewportHeight(window.innerHeight);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (!openId) return;
    // The legacy set each field's value as a property, which leaves the caret at the end; the field opens the same way.
    const frame = requestAnimationFrame(() => {
      const field = listRef.current?.querySelector<HTMLInputElement | HTMLTextAreaElement>(`.en-note[data-id="${CSS.escape(openId)}"] .en-${focusField}`);
      field?.setSelectionRange(field.value.length, field.value.length);
      field?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [openId, focusField]);

  const showHistory = () => {
    collapseDeck();
    if (onHistory) onHistory();
    else void goToView("notes");
  };

  const isRecent = sortMode === "recent";
  const sortTitle = isRecent ? "Ordenadas por últimas editadas · clic para orden manual" : "Orden manual · clic para ver las últimas editadas primero";
  const railClassName = [deckState, isStaggered && "staggered", maxScrollNow > 0 && "tall"].filter(Boolean).join(" ");

  return createPortal(
    <>
      <div
        id="en-rail"
        ref={railRef}
        className={railClassName}
        hidden={!settings.enabled}
        data-side={settings.side}
        data-compact={settings.compact ? "1" : "0"}
        style={{ "--count": String(ordered.length), "--scroll": `${scroll}px` }}
      >
        <div className="en-notes" ref={listRef}>
          {ordered.map((note: EdgeNote, index) => (
            <DeckNote
              key={note.id}
              note={note}
              index={index}
              total={ordered.length}
              color={edgeColorOf(note, settings)}
              isOpen={note.id === openId}
              isHovered={index === hoveredIndex}
              isDragging={index === draggingIndex}
            />
          ))}
        </div>
        <div className="en-tools">
          <button
            type="button"
            className="en-sort"
            aria-pressed={isRecent}
            title={sortTitle}
            aria-label={sortTitle}
            onMouseDown={(event) => {
              event.preventDefault();
              toggleSortMode();
            }}
          >
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M7 4v16M3 16l4 4 4-4" />
              <path d="M14 6h7M14 12h5M14 18h3" />
            </svg>
          </button>
          <button
            type="button"
            className="en-history"
            title="Historial de notas"
            aria-label="Historial de notas"
            onMouseDown={(event) => {
              event.preventDefault();
              showHistory();
            }}
          >
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
              <path d="M3 3v5h5" />
              <path d="M12 7v5l3 2" />
            </svg>
          </button>
          <button
            type="button"
            className="en-add"
            title="Nueva nota"
            aria-label="Nueva nota"
            onMouseDown={(event) => {
              event.preventDefault();
              addNoteFromDeck();
            }}
          >
            +
          </button>
        </div>
      </div>
      <EdgeContextMenu ref={contextMenuRef} />
      <EdgeToast ref={toastRef} />
    </>,
    document.body,
  );
};
