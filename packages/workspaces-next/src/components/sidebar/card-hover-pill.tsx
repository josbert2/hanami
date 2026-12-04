import { useEffect, useRef } from "react";

const ROWS = ".workspace-row, .session-row, .session-more";

// The hover background of the open card (beUI's Shared Layout Background): one pill that slides from row to row
// instead of each row lighting up on its own. It lives inside .ws-open-card and follows the pointer there.
export const CardHoverPill = () => {
  const pillRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const pill = pillRef.current;
    const card = pill?.parentElement;
    if (!pill || !card) return;
    const onOver = (event: PointerEvent) => {
      const row = event.target instanceof Element ? event.target.closest(ROWS) : null;
      if (!row || !card.contains(row)) return;
      const box = card.getBoundingClientRect();
      const rect = row.getBoundingClientRect();
      // The first hover appears where the row is, without sliding in from the corner.
      if (!pill.classList.contains("is-on")) pill.style.transition = "none";
      pill.style.width = `${rect.width}px`;
      pill.style.height = `${rect.height}px`;
      pill.style.transform = `translate(${rect.left - box.left}px, ${rect.top - box.top}px)`;
      pill.getBoundingClientRect();
      pill.style.transition = "";
      pill.classList.add("is-on");
    };
    const onLeave = () => pill.classList.remove("is-on");
    card.addEventListener("pointerover", onOver);
    card.addEventListener("pointerleave", onLeave);
    return () => {
      card.removeEventListener("pointerover", onOver);
      card.removeEventListener("pointerleave", onLeave);
    };
  }, []);
  return <span ref={pillRef} className="card-hover-pill" aria-hidden="true" />;
};
