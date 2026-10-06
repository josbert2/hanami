import { type KeyboardEvent, type PointerEvent, useCallback, useEffect, useRef } from "react";
import { flushSync } from "react-dom";
import { useSidebarPrefsStore } from "@/stores/sidebar-prefs-store";
import {
  GROUP_DRAG_CLICK_GUARD_MS,
  GROUP_DRAG_EDGE_PX,
  GROUP_DRAG_FALLBACK_GAP_PX,
  GROUP_DRAG_SCROLL_STEP_PX,
  GROUP_DRAG_THRESHOLD_PX,
  GROUP_FLASH_MS,
  GROUP_LIFT_SCALE,
  GROUP_SETTLE_EASING,
  GROUP_SETTLE_MS,
} from "./sidebar-constants";

interface GroupBlock {
  name: string | null;
  header: HTMLElement;
  elements: HTMLElement[];
  top: number;
  bottom: number;
}

interface ActiveSort {
  zoneIsBottom: boolean;
  blocks: GroupBlock[];
  movable: GroupBlock[];
  dragged: GroupBlock;
  from: number;
  target: number;
  span: number;
  dy: number;
}

interface PendingSort {
  header: HTMLElement;
  startY: number;
  pointerId: number;
  active: ActiveSort | null;
}

// A category's block: its header plus the rows after it, up to the next header.
const groupBlocks = (zone: Element): GroupBlock[] =>
  [...zone.children]
    .filter((element): element is HTMLElement => element instanceof HTMLElement && element.matches(".group-header"))
    .map((header) => {
      const elements = [header];
      for (let next = header.nextElementSibling; next instanceof HTMLElement && !next.matches(".group-header, .sidebar-bottom-groups"); next = next.nextElementSibling) elements.push(next);
      const last = elements.at(-1) ?? header;
      const top = header.offsetTop - (parseFloat(getComputedStyle(header).marginTop) || 0);
      return { name: header.dataset.groupDrag ?? null, header, elements, top, bottom: last.offsetTop + last.offsetHeight };
    });

const prefersReducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// Reorder categories by dragging their header: the whole category (header and its workspaces) lifts and follows the
// pointer, the others slide out of the way, and on release it settles into place. Esc cancels; Alt+↑/↓ moves the
// focused category with the keyboard. Moves stay within the top list or within the bottom one.
export const useGroupSort = () => {
  const listRef = useRef<HTMLElement>(null);
  const sortRef = useRef<PendingSort | null>(null);
  const dragEndedAtRef = useRef(0);

  const headerNamed = (name: string) => listRef.current?.querySelector<HTMLElement>(`[data-group-drag="${CSS.escape(name)}"]`) ?? null;
  const allGroupNames = () => [...(listRef.current?.querySelectorAll<HTMLElement>("[data-group-drag]") ?? [])].map((header) => header.dataset.groupDrag ?? "");

  const commitOrder = useCallback((zoneNames: string[], zoneIsBottom: boolean) => {
    const others = allGroupNames().filter((name) => !zoneNames.includes(name));
    const shown = zoneIsBottom ? [...others, ...zoneNames] : [...zoneNames, ...others];
    const { groupOrder, setGroupOrder } = useSidebarPrefsStore.getState();
    flushSync(() => setGroupOrder([...shown, ...groupOrder.filter((group) => !shown.includes(group))]));
  }, []);

  const settleGroup = useCallback((name: string, fromTop: number) => {
    const header = headerNamed(name);
    const block = header?.parentElement ? groupBlocks(header.parentElement).find((candidate) => candidate.name === name) : undefined;
    if (!header || !block) return;
    const delta = fromTop - block.top;
    if (!delta || prefersReducedMotion()) return;
    for (const element of block.elements) {
      element.animate([{ transform: `translateY(${delta}px)${element === header ? ` ${GROUP_LIFT_SCALE}` : ""}` }, { transform: "none" }], { duration: GROUP_SETTLE_MS, easing: GROUP_SETTLE_EASING });
    }
    header.animate([{ backgroundColor: "color-mix(in srgb, var(--accent, #c6f432) 14%, transparent)" }, { backgroundColor: "transparent" }], { duration: GROUP_FLASH_MS, easing: "ease-out" });
  }, []);

  const endSort = useCallback(
    (shouldCommit: boolean) => {
      const sort = sortRef.current;
      sortRef.current = null;
      const active = sort?.active;
      if (!active) return;
      dragEndedAtRef.current = Date.now();
      listRef.current?.classList.remove("is-sorting");
      const visualTop = active.dragged.top + active.dy;
      for (const block of active.blocks) {
        for (const element of block.elements) {
          element.style.transform = "";
          element.classList.remove("is-lifted", "is-lifted-row");
        }
      }
      if (shouldCommit && active.target !== active.from && active.dragged.name) {
        const names = active.movable.map((block) => block.name ?? "");
        names.splice(active.from, 1);
        names.splice(active.target, 0, active.dragged.name);
        commitOrder(names, active.zoneIsBottom);
      }
      if (active.dragged.name) settleGroup(active.dragged.name, visualTop);
    },
    [commitOrder, settleGroup],
  );

  useEffect(() => {
    const onPointerMove = (event: globalThis.PointerEvent) => {
      const sort = sortRef.current;
      const list = listRef.current;
      if (!sort || !list || event.pointerId !== sort.pointerId) return;
      const dy = event.clientY - sort.startY;
      if (!sort.active) {
        if (Math.abs(dy) < GROUP_DRAG_THRESHOLD_PX) return;
        const zone = sort.header.parentElement;
        if (!zone) return;
        const blocks = groupBlocks(zone);
        const movable = blocks.filter((block) => block.name);
        const from = movable.findIndex((block) => block.header === sort.header);
        const dragged = movable[from];
        if (!dragged) {
          sortRef.current = null;
          return;
        }
        const span = (movable[from + 1]?.top ?? dragged.bottom + GROUP_DRAG_FALLBACK_GAP_PX) - dragged.top;
        sort.active = { zoneIsBottom: zone.classList.contains("sidebar-bottom-groups"), blocks, movable, dragged, from, target: from, span, dy: 0 };
        list.classList.add("is-sorting");
        sort.header.setPointerCapture?.(event.pointerId);
        for (const element of dragged.elements) element.classList.add(element === sort.header ? "is-lifted" : "is-lifted-row");
      }
      const active = sort.active;
      const box = list.getBoundingClientRect();
      if (event.clientY < box.top + GROUP_DRAG_EDGE_PX) list.scrollTop -= GROUP_DRAG_SCROLL_STEP_PX;
      else if (event.clientY > box.bottom - GROUP_DRAG_EDGE_PX) list.scrollTop += GROUP_DRAG_SCROLL_STEP_PX;
      active.dy = dy;
      for (const element of active.dragged.elements) element.style.transform = `translateY(${dy}px)${element === sort.header ? ` ${GROUP_LIFT_SCALE}` : ""}`;
      const middle = active.dragged.top + dy + (active.dragged.bottom - active.dragged.top) / 2;
      let target = active.from;
      active.movable.forEach((block, index) => {
        const blockMiddle = (block.top + block.bottom) / 2;
        if (index < active.from && middle < blockMiddle) target = Math.min(target, index);
        if (index > active.from && middle > blockMiddle) target = Math.max(target, index);
      });
      active.target = target;
      active.movable.forEach((block, index) => {
        if (block === active.dragged) return;
        const shift = index >= target && index < active.from ? active.span : index <= target && index > active.from ? -active.span : 0;
        for (const element of block.elements) element.style.transform = shift ? `translateY(${shift}px)` : "";
      });
    };
    const onPointerUp = (event: globalThis.PointerEvent) => {
      if (sortRef.current && event.pointerId === sortRef.current.pointerId) endSort(true);
    };
    const onPointerCancel = () => sortRef.current && endSort(false);
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      const active = sortRef.current?.active;
      if (event.key !== "Escape" || !active) return;
      event.preventDefault();
      active.target = active.from;
      endSort(false);
    };
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerCancel);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerCancel);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [endSort]);

  const onPointerDown = useCallback((event: PointerEvent<HTMLElement>) => {
    const header = event.button === 0 && event.target instanceof Element ? event.target.closest<HTMLElement>(".group-header[data-group-drag]") : null;
    if (header) sortRef.current = { header, startY: event.clientY, pointerId: event.pointerId, active: null };
  }, []);

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      const header = event.altKey && ["ArrowUp", "ArrowDown"].includes(event.key) && event.target instanceof Element ? event.target.closest<HTMLElement>(".group-header[data-group-drag]") : null;
      const zone = header?.parentElement;
      const name = header?.dataset.groupDrag;
      if (!zone || !name) return;
      event.preventDefault();
      const blocks = groupBlocks(zone).filter((block) => block.name);
      const names = blocks.map((block) => block.name ?? "");
      const from = names.indexOf(name);
      const to = from + (event.key === "ArrowUp" ? -1 : 1);
      if (to < 0 || to >= names.length) return;
      const before = blocks[from]?.top ?? 0;
      names.splice(to, 0, ...names.splice(from, 1));
      commitOrder(names, zone.classList.contains("sidebar-bottom-groups"));
      settleGroup(name, before);
      headerNamed(name)?.focus();
    },
    [commitOrder, settleGroup],
  );

  const isClickAfterDrag = useCallback(() => Boolean(dragEndedAtRef.current) && Date.now() - dragEndedAtRef.current < GROUP_DRAG_CLICK_GUARD_MS, []);

  return { listRef, onPointerDown, onKeyDown, isClickAfterDrag };
};
