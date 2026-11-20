import { type KeyboardEvent, type PointerEvent, useRef } from "react";

// Ordenar arrastrando, sin librería: los hermanos se corren con transform mientras arrastras y al soltar se guarda el
// orden nuevo. Arranca después de 5 px, así un clic sigue abriendo el bot. Con Alt + flechas se mueve con el teclado.

const START_PX = 5;

interface Drag {
  id: string;
  from: number;
  to: number;
  startX: number;
  startY: number;
  els: HTMLElement[];
  rects: DOMRect[];
  isActive: boolean;
}

const moved = (ids: string[], from: number, to: number) => {
  const next = [...ids];
  const [id] = next.splice(from, 1);
  next.splice(to, 0, id!);
  return next;
};

export const useDragOrder = (ids: string[], onMove: (ids: string[]) => void, { handle }: { handle?: string } = {}) => {
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);

  const paint = (state: Drag, dx: number, dy: number) => {
    state.els.forEach((el, index) => {
      if (index === state.from) {
        el.style.transform = `translate(${dx}px, ${dy}px) scale(1.04)`;
        return;
      }
      const target = state.from < state.to && index > state.from && index <= state.to ? index - 1 : state.to < state.from && index >= state.to && index < state.from ? index + 1 : index;
      el.style.transform = target === index ? "" : `translate(${state.rects[target]!.left - state.rects[index]!.left}px, ${state.rects[target]!.top - state.rects[index]!.top}px)`;
    });
  };

  const finish = (state: Drag) => {
    const container = state.els[0]?.parentElement;
    for (const el of state.els) {
      el.style.transition = "none";
      el.style.transform = "";
      el.classList.remove("is-dragging");
    }
    container?.classList.remove("is-sorting");
    if (state.isActive && state.to !== state.from) onMove(moved(ids, state.from, state.to));
    requestAnimationFrame(() => {
      for (const el of state.els) el.style.transition = "";
    });
  };

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0 || (handle && !(event.target as HTMLElement).closest(handle))) return;
    const item = event.currentTarget;
    const els = [...(item.parentElement?.querySelectorAll<HTMLElement>(":scope > [data-drag-id]") ?? [])];
    const from = els.indexOf(item);
    if (from < 0 || els.length < 2) return;
    const state: Drag = { id: item.dataset.dragId!, from, to: from, startX: event.clientX, startY: event.clientY, els, rects: els.map((el) => el.getBoundingClientRect()), isActive: false };
    drag.current = state;
    const onMoveEvent = (moveEvent: globalThis.PointerEvent) => {
      const dx = moveEvent.clientX - state.startX;
      const dy = moveEvent.clientY - state.startY;
      if (!state.isActive) {
        if (Math.hypot(dx, dy) < START_PX) return;
        state.isActive = true;
        item.classList.add("is-dragging");
        item.parentElement?.classList.add("is-sorting");
      }
      // El lugar más cercano al centro de lo que arrastras.
      const own = state.rects[state.from]!;
      const x = own.left + own.width / 2 + dx;
      const y = own.top + own.height / 2 + dy;
      let best = state.from;
      let bestDistance = Infinity;
      state.rects.forEach((rect, index) => {
        const distance = Math.hypot(rect.left + rect.width / 2 - x, rect.top + rect.height / 2 - y);
        if (distance < bestDistance) [best, bestDistance] = [index, distance];
      });
      state.to = best;
      paint(state, dx, dy);
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMoveEvent);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      if (state.isActive) {
        suppressClick.current = true;
        window.setTimeout(() => (suppressClick.current = false), 0);
      }
      finish(state);
      drag.current = null;
    };
    window.addEventListener("pointermove", onMoveEvent);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (!event.altKey) return;
    const step = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[event.key];
    const from = ids.indexOf(event.currentTarget.dataset.dragId ?? "");
    if (!step || from < 0) return;
    const to = Math.min(ids.length - 1, Math.max(0, from + step));
    event.preventDefault();
    if (to !== from) onMove(moved(ids, from, to));
  };

  return (id: string) => ({
    "data-drag-id": id,
    onPointerDown,
    onKeyDown,
    // Sin esto, la imagen de la mascota arranca el arrastre nativo del navegador y corta este.
    onDragStart: (event: { preventDefault: () => void }) => event.preventDefault(),
    onClickCapture: (event: { preventDefault: () => void; stopPropagation: () => void }) => {
      if (!suppressClick.current) return;
      event.preventDefault();
      event.stopPropagation();
    },
  });
};
