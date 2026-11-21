import { useEffect } from "react";
import { TOOLTIP_EDGE_PX, TOOLTIP_GAP_PX, TOOLTIP_HIDE_EVENTS, TOOLTIP_ICON_SELECTOR, TOOLTIP_SHOW_DELAY_MS } from "./tooltip-constants";

// A title moves to data-tip on first hover so the native box never shows; icon-only controls fall back to aria-label.
const textFor = (element: HTMLElement) => {
  const title = element.getAttribute("title");
  if (title !== null) {
    element.dataset.tip = title;
    element.removeAttribute("title");
  }
  return element.dataset.tip || (element.matches(TOOLTIP_ICON_SELECTOR) ? element.getAttribute("aria-label") : "") || "";
};

const findTarget = (node: EventTarget | null) => {
  const element = node instanceof Element ? node.closest(`[title], [data-tip], ${TOOLTIP_ICON_SELECTOR}`) : null;
  return element instanceof HTMLElement && textFor(element) ? element : null;
};

const place = (bubble: HTMLDivElement, target: HTMLElement) => {
  // Inside a modal <dialog> (top layer) the bubble has to live in the dialog to show above it.
  const host = target.closest("dialog[open]") ?? document.body;
  if (bubble.parentElement !== host) host.append(bubble);
  const rect = target.getBoundingClientRect();
  const width = bubble.offsetWidth;
  const height = bubble.offsetHeight;
  // The side can come from the element or from a container (the right rail asks for «left» for all its buttons).
  const side = target.closest<HTMLElement>("[data-tip-side]")?.dataset.tipSide;
  if (side === "left") {
    bubble.style.left = `${Math.max(TOOLTIP_EDGE_PX, rect.left - TOOLTIP_GAP_PX - width)}px`;
    bubble.style.top = `${rect.top + rect.height / 2 - height / 2}px`;
    bubble.dataset.side = "left";
    return;
  }
  if (side === "right") {
    bubble.style.left = `${rect.right + TOOLTIP_GAP_PX}px`;
    bubble.style.top = `${rect.top + rect.height / 2 - height / 2}px`;
    bubble.dataset.side = "right";
    return;
  }
  const isAbove = rect.top - TOOLTIP_GAP_PX - height >= TOOLTIP_EDGE_PX;
  const left = Math.max(TOOLTIP_EDGE_PX, Math.min(window.innerWidth - width - TOOLTIP_EDGE_PX, rect.left + rect.width / 2 - width / 2));
  bubble.style.left = `${left}px`;
  bubble.style.top = `${isAbove ? rect.top - TOOLTIP_GAP_PX - height : rect.bottom + TOOLTIP_GAP_PX}px`;
  bubble.dataset.side = isAbove ? "top" : "bottom";
  bubble.style.setProperty("--arrow-x", `${rect.left + rect.width / 2 - left}px`);
};

// The legacy tooltip.js: one shared bubble for the whole app, driven by document listeners. Mount it once.
export const Tooltip = () => {
  useEffect(() => {
    const bubble = document.createElement("div");
    bubble.className = "ui-tooltip";
    bubble.setAttribute("role", "tooltip");
    bubble.hidden = true;
    document.body.append(bubble);
    let showTimer = 0;
    let currentTarget: HTMLElement | null = null;

    const hide = () => {
      window.clearTimeout(showTimer);
      currentTarget = null;
      bubble.hidden = true;
    };
    const onMouseOver = (event: MouseEvent) => {
      const target = findTarget(event.target);
      if (target === currentTarget) return;
      hide();
      if (!target) return;
      currentTarget = target;
      showTimer = window.setTimeout(() => {
        if (currentTarget !== target || !target.isConnected) return;
        bubble.textContent = textFor(target);
        bubble.hidden = false;
        bubble.classList.remove("is-in");
        place(bubble, target);
        void bubble.offsetWidth;
        bubble.classList.add("is-in");
      }, TOOLTIP_SHOW_DELAY_MS);
    };
    const onMouseOut = (event: MouseEvent) => {
      if (currentTarget && !(event.relatedTarget instanceof Node && currentTarget.contains(event.relatedTarget))) hide();
    };

    document.addEventListener("mouseover", onMouseOver);
    document.addEventListener("mouseout", onMouseOut);
    for (const type of TOOLTIP_HIDE_EVENTS) document.addEventListener(type, hide, true);
    return () => {
      hide();
      document.removeEventListener("mouseover", onMouseOver);
      document.removeEventListener("mouseout", onMouseOut);
      for (const type of TOOLTIP_HIDE_EVENTS) document.removeEventListener(type, hide, true);
      bubble.remove();
    };
  }, []);
  return null;
};
