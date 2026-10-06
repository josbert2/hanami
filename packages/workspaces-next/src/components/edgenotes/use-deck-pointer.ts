import { type RefObject, useEffect } from "react";
import { flushSync } from "react-dom";
import {
  CONTEXT_MENU_HEIGHT_PX,
  CONTEXT_MENU_MARGIN_PX,
  CONTEXT_MENU_WIDTH_PX,
  DRAG_THRESHOLD_PX,
  EDGE_NEAR_SLACK_PX,
  LIVE_PAD_PX,
  OUTSIDE_SLACK_PX,
  PROBE_WIDTH_PX,
  WHEEL_PROBE_INSET_PX,
} from "./edgenotes-constants";
import { closeContextMenu, collapseDeck, cycleNoteColor, deleteNote, moveNote, openNote, saveNotesNow, setDeckState, setHovered, togglePin } from "./edgenotes-actions";
import { useEdgeNotesStore } from "./edgenotes-store";
import type { DeckMetrics, EdgeNote } from "./edgenotes-types";

export interface DeckElements {
  rail: RefObject<HTMLDivElement | null>;
  list: RefObject<HTMLDivElement | null>;
  contextMenu: RefObject<HTMLDivElement | null>;
  toast: RefObject<HTMLDivElement | null>;
}

export interface DeckPointerState {
  metrics: DeckMetrics;
  ordered: EdgeNote[];
  lastCursorY: number;
}

interface DragState {
  fromIndex: number;
  startY: number;
  didMove: boolean;
}

interface DeckPointerOptions {
  elements: DeckElements;
  pointer: RefObject<DeckPointerState>;
  applyHoverAnchor: (index: number | null, cursorY?: number) => void;
  onWheelScroll: (deltaY: number) => void;
  maxScroll: () => number;
}

const store = useEdgeNotesStore;
const isLeftSide = () => store.getState().settings.side === "left";

// The deck fans when the cursor reaches the edge and folds when it leaves the live region. Hover and clicks are
// resolved against each tab's fixed slot, not the DOM, because the open card covers its neighbors.
export const useDeckPointer = ({ elements, pointer, applyHoverAnchor, onWheelScroll, maxScroll }: DeckPointerOptions) => {
  useEffect(() => {
    let drag: DragState | null = null;
    const noteElements = () => [...(elements.list.current?.querySelectorAll<HTMLElement>(".en-note") ?? [])];

    const noteUnderCursor = (cursorX: number, cursorY: number) => {
      const list = elements.list.current;
      if (!list) return null;
      const { metrics } = pointer.current;
      const box = list.getBoundingClientRect();
      const pitch = metrics.tabHeight + metrics.gap;
      const { hoveredIndex } = store.getState();
      const isOutside = isLeftSide() ? cursorX > metrics.tabWidth + OUTSIDE_SLACK_PX : cursorX < window.innerWidth - metrics.tabWidth - OUTSIDE_SLACK_PX;
      if (isOutside && hoveredIndex !== null) {
        const center = box.top + hoveredIndex * pitch + metrics.tabHeight / 2;
        if (Math.abs(cursorY - center) <= metrics.cardHeight / 2) return hoveredIndex;
      }
      const index = Math.floor((cursorY - box.top) / pitch);
      if (index < 0 || index >= noteElements().length) return null;
      return cursorY - box.top - index * pitch <= metrics.tabHeight ? index : null;
    };

    // The live region: the deck plus whatever sticks out of it (the open card, the menu, the toast).
    const insideLive = (cursorX: number, cursorY: number) => {
      const rail = elements.rail.current;
      if (!rail) return false;
      const box = rail.getBoundingClientRect();
      let [left, top, right, bottom] = [box.left, box.top, box.right, box.bottom];
      const extras = [elements.contextMenu.current, elements.toast.current].filter((element): element is HTMLDivElement => Boolean(element && !element.hidden));
      for (const element of [...noteElements(), ...extras]) {
        const rect = element.getBoundingClientRect();
        left = Math.min(left, rect.left);
        top = Math.min(top, rect.top);
        right = Math.max(right, rect.right);
        bottom = Math.max(bottom, rect.bottom);
      }
      return cursorX >= left - LIVE_PAD_PX && cursorX <= right + LIVE_PAD_PX && cursorY >= top - LIVE_PAD_PX && cursorY <= bottom + LIVE_PAD_PX;
    };

    const nearEdge = (cursorX: number, cursorY: number) => {
      const rail = elements.rail.current;
      if (!rail) return false;
      const box = rail.getBoundingClientRect();
      const isAtEdge = isLeftSide() ? cursorX <= PROBE_WIDTH_PX : cursorX >= window.innerWidth - PROBE_WIDTH_PX;
      return isAtEdge && cursorY >= box.top - EDGE_NEAR_SLACK_PX && cursorY <= box.bottom + EDGE_NEAR_SLACK_PX;
    };

    const trackHover = (event: MouseEvent) => {
      const { settings, deckState, hoveredIndex } = store.getState();
      if (!settings.enabled || drag) return;
      pointer.current.lastCursorY = event.clientY;
      if (deckState === "collapsed") {
        if (nearEdge(event.clientX, event.clientY)) setDeckState("fanned");
        return;
      }
      if (deckState === "fanned" && !insideLive(event.clientX, event.clientY)) {
        setHovered(null);
        applyHoverAnchor(null);
        setDeckState("collapsed");
        return;
      }
      const next = noteUnderCursor(event.clientX, event.clientY);
      if (next !== hoveredIndex || (next !== null && deckState === "fanned")) {
        setHovered(next);
        applyHoverAnchor(next, event.clientY);
      }
    };

    const trackDrag = (event: MouseEvent) => {
      if (!drag) return;
      if (!drag.didMove && Math.abs(event.clientY - drag.startY) < DRAG_THRESHOLD_PX) return;
      if (!drag.didMove) {
        drag.didMove = true;
        store.setState({ draggingIndex: drag.fromIndex });
      }
      const target = noteUnderCursor(event.clientX, event.clientY);
      if (target === null || target === drag.fromIndex) return;
      const { ordered } = pointer.current;
      if (ordered[target]?.pinned !== ordered[drag.fromIndex]?.pinned) return;
      const fromIndex = drag.fromIndex;
      flushSync(() => {
        moveNote(fromIndex, target);
        store.setState({ hoveredIndex: target, draggingIndex: target });
      });
      drag.fromIndex = target;
      applyHoverAnchor(target);
    };

    const onMouseDown = (event: MouseEvent) => {
      const { settings, contextMenu, deckState, hoveredIndex, openId } = store.getState();
      if (!settings.enabled) return;
      const target = event.target instanceof Element ? event.target : null;
      if (contextMenu && !target?.closest(".en-ctx")) closeContextMenu();
      if (target?.closest(".en-ctx, .en-toast, .en-add, .en-sort, .en-history, .en-history-panel")) return;
      if (deckState === "expanded" && !insideLive(event.clientX, event.clientY)) return collapseDeck();
      if (deckState === "collapsed" || hoveredIndex === null || event.button !== 0) return;
      const note = pointer.current.ordered[hoveredIndex];
      if (!note || note.id === openId) return;
      event.preventDefault();
      drag = { fromIndex: hoveredIndex, startY: event.clientY, didMove: false };
    };

    const onMouseUp = () => {
      if (!drag) return;
      const { fromIndex, didMove } = drag;
      drag = null;
      if (didMove) {
        store.setState({ draggingIndex: null });
        saveNotesNow();
        return;
      }
      const note = pointer.current.ordered[fromIndex];
      if (note && note.id !== store.getState().openId) openNote(note.id);
    };

    const onContextMenu = (event: MouseEvent) => {
      const { settings, deckState, hoveredIndex } = store.getState();
      if (!settings.enabled || deckState === "collapsed" || hoveredIndex === null || !insideLive(event.clientX, event.clientY)) return;
      const note = pointer.current.ordered[hoveredIndex];
      if (!note) return;
      event.preventDefault();
      store.setState({
        contextMenu: {
          noteId: note.id,
          left: Math.max(CONTEXT_MENU_MARGIN_PX, Math.min(event.clientX, window.innerWidth - CONTEXT_MENU_WIDTH_PX - CONTEXT_MENU_MARGIN_PX)),
          top: Math.max(CONTEXT_MENU_MARGIN_PX, Math.min(event.clientY, window.innerHeight - CONTEXT_MENU_HEIGHT_PX - CONTEXT_MENU_MARGIN_PX)),
        },
      });
    };

    const onWheel = (event: WheelEvent) => {
      if (store.getState().deckState === "collapsed" || maxScroll() === 0) return;
      event.preventDefault();
      flushSync(() => onWheelScroll(event.deltaY));
      const next = noteUnderCursor(isLeftSide() ? WHEEL_PROBE_INSET_PX : window.innerWidth - WHEEL_PROBE_INSET_PX, pointer.current.lastCursorY);
      if (next !== store.getState().hoveredIndex) {
        setHovered(next);
        applyHoverAnchor(next);
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      const { settings, contextMenu, deckState, openId, notes } = store.getState();
      if (!settings.enabled) return;
      if (event.key === "Escape" && contextMenu) return closeContextMenu();
      if (event.key === "Escape" && deckState === "expanded") {
        event.preventDefault();
        event.stopPropagation();
        return collapseDeck();
      }
      const note = notes.find((candidate) => candidate.id === openId);
      if (!note || !event.ctrlKey) return;
      if (event.key === "p") {
        event.preventDefault();
        togglePin(note.id);
      } else if (event.key === ".") {
        event.preventDefault();
        cycleNoteColor(note.id);
      } else if (event.key === "Backspace" && event.target instanceof Element && event.target.closest(".en-note")) {
        event.preventDefault();
        deleteNote(note.id);
      }
    };

    const onBlur = () => store.getState().deckState === "expanded" && collapseDeck();
    const onDragStart = (event: DragEvent) => event.target instanceof Element && event.target.closest("#en-rail") && event.preventDefault();

    const rail = elements.rail.current;
    document.addEventListener("mousemove", trackHover);
    document.addEventListener("mousemove", trackDrag);
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("mouseup", onMouseUp);
    document.addEventListener("contextmenu", onContextMenu);
    document.addEventListener("keydown", onKeyDown, { capture: true });
    rail?.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("blur", onBlur);
    window.addEventListener("dragstart", onDragStart);
    return () => {
      document.removeEventListener("mousemove", trackHover);
      document.removeEventListener("mousemove", trackDrag);
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("mouseup", onMouseUp);
      document.removeEventListener("contextmenu", onContextMenu);
      document.removeEventListener("keydown", onKeyDown, { capture: true });
      rail?.removeEventListener("wheel", onWheel);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("dragstart", onDragStart);
    };
  }, [elements, pointer, applyHoverAnchor, onWheelScroll, maxScroll]);
};
