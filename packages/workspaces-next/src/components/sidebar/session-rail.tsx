import { type RefObject, useEffect, useState } from "react";
import "@/styles/session-rail.css";

// Wasin's rail: a faint dashed guide down the sessions, a full rail that ends in a curve pointing at the open session
// and a fainter one following the pointer; both glide to their row with a spring.
const RAIL_CORNER_PX = 6;

const Rail = ({ y, isShown, tone }: { y: number | null; isShown: boolean; tone: "active" | "hover" }) => (
  <span className={`session-rail is-${tone}`} data-shown={isShown && y !== null ? "" : undefined} aria-hidden="true">
    <i style={{ height: `${Math.max(0, (y ?? 0) - RAIL_CORNER_PX)}px` }} />
    <svg width="12" height="7" viewBox="0 0 12 7" style={{ top: `${(y ?? 0) - RAIL_CORNER_PX}px` }}>
      <path d="M0.5 0a6 6 0 0 0 6 6H12" />
    </svg>
  </span>
);

// `rows`: which elements are the rows (the sessions under the open workspace, or the workspaces in the narrow bar).
export const SessionRail = ({ listRef, rowCount, rows: rowSelector = ":scope > .session-row, :scope > * > .session-row" }: { listRef: RefObject<HTMLElement | null>; rowCount: number; rows?: string }) => {
  const [centers, setCenters] = useState<number[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const rows = () => [...list.querySelectorAll<HTMLElement>(rowSelector)];
    const measure = () => {
      const all = rows();
      setCenters(all.map((row) => row.offsetTop + row.offsetHeight / 2));
      setActiveIndex(all.findIndex((row) => row.getAttribute("aria-current") === "true"));
    };
    const resize = new ResizeObserver(measure);
    resize.observe(list);
    const changes = new MutationObserver(measure);
    changes.observe(list, { subtree: true, attributes: true, attributeFilter: ["aria-current"], childList: true });
    const onOver = (event: PointerEvent) => {
      const row = event.target instanceof Element ? event.target.closest(rowSelector.includes("workspace-row") ? ".workspace-row" : ".session-row") : null;
      setHoverIndex(row ? rows().indexOf(row as HTMLElement) : null);
    };
    const onLeave = () => setHoverIndex(null);
    list.addEventListener("pointerover", onOver);
    list.addEventListener("pointerleave", onLeave);
    measure();
    return () => {
      resize.disconnect();
      changes.disconnect();
      list.removeEventListener("pointerover", onOver);
      list.removeEventListener("pointerleave", onLeave);
    };
  }, [listRef, rowCount, rowSelector]);

  const activeY = activeIndex < 0 ? null : (centers[activeIndex] ?? null);
  const hoverY = hoverIndex === null || hoverIndex < 0 ? null : (centers[hoverIndex] ?? null);
  return (
    <>
      <span className="session-rail-guide" aria-hidden="true" />
      <Rail y={hoverY} isShown={hoverIndex !== null && hoverIndex !== activeIndex} tone="hover" />
      <Rail y={activeY} isShown={activeY !== null} tone="active" />
    </>
  );
};
