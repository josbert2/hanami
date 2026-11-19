import { useSignal } from "@preact/signals";
import { useEffect, useRef } from "preact/hooks";
import { createPortal } from "preact/compat";
import { OUTPUT_PREVIEW_Z_INDEX, REACT_SCAN_ROOT_ID } from "~web/constants";

// One tooltip for everything Lens draws, instead of the browser's: a native `title` shows below the cursor, in the
// system's grey bar, covering whatever is under the toolbar. On hover the `title` moves to `data-tip` (and to
// aria-label when there's none, so it keeps its accessible name) and this pill shows it above the element, or below
// it when the element is in the top half of the screen (the island).
const SHOW_DELAY_MS = 350;
const GAP_PX = 8;
const VIEWPORT_MARGIN_PX = 8;

interface TooltipState {
  text: string;
  left: number;
  top?: number;
  bottom?: number;
}

const takeTip = (element: HTMLElement) => {
  const title = element.getAttribute("title");
  if (title) {
    element.setAttribute("data-tip", title);
    if (!element.hasAttribute("aria-label") && !element.textContent?.trim()) element.setAttribute("aria-label", title);
    element.removeAttribute("title");
  }
  return element.getAttribute("data-tip") ?? "";
};

export const LensTooltip = () => {
  const tooltip = useSignal<TooltipState | null>(null);
  const refTooltip = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const shadowRoot = document.getElementById(REACT_SCAN_ROOT_ID)?.shadowRoot;
    if (!shadowRoot) return;
    let timer = 0;
    let anchor: HTMLElement | null = null;
    const hide = () => {
      window.clearTimeout(timer);
      anchor = null;
      tooltip.value = null;
    };
    const handlePointerOver = (event: Event) => {
      const target = (event.target as HTMLElement | null)?.closest?.<HTMLElement>("[title], [data-tip]");
      if (!target || target === anchor) return;
      hide();
      const text = takeTip(target);
      if (!text) return;
      anchor = target;
      timer = window.setTimeout(() => {
        if (anchor !== target || !target.isConnected) return;
        const rect = target.getBoundingClientRect();
        const left = rect.left + rect.width / 2;
        tooltip.value =
          rect.top < window.innerHeight / 2
            ? { text, left, top: rect.bottom + GAP_PX }
            : { text, left, bottom: window.innerHeight - rect.top + GAP_PX };
      }, SHOW_DELAY_MS);
    };
    const handlePointerOut = (event: Event) => {
      const next = (event as PointerEvent).relatedTarget as Node | null;
      if (anchor && next && anchor.contains(next)) return;
      hide();
    };
    shadowRoot.addEventListener("pointerover", handlePointerOver);
    shadowRoot.addEventListener("pointerout", handlePointerOut);
    shadowRoot.addEventListener("pointerdown", hide, true);
    window.addEventListener("scroll", hide, true);
    return () => {
      hide();
      shadowRoot.removeEventListener("pointerover", handlePointerOver);
      shadowRoot.removeEventListener("pointerout", handlePointerOut);
      shadowRoot.removeEventListener("pointerdown", hide, true);
      window.removeEventListener("scroll", hide, true);
    };
  }, []);

  // Keep it inside the window once its width is known.
  useEffect(() => {
    const element = refTooltip.current;
    if (!element || !tooltip.value) return;
    const half = element.offsetWidth / 2 + VIEWPORT_MARGIN_PX;
    const left = Math.min(Math.max(tooltip.value.left, half), window.innerWidth - half);
    element.style.left = `${left}px`;
  }, [tooltip.value]);

  const shadowRoot = document.getElementById(REACT_SCAN_ROOT_ID)?.shadowRoot;
  if (!tooltip.value || !shadowRoot) return null;
  // Portaled to the shadow root: inside the toolbar's transformed panel, `fixed` would be relative to the panel.
  return createPortal(
    <div
      ref={refTooltip}
      role="tooltip"
      className="fixed w-max max-w-[280px] px-2.5 py-1.5 rounded-xl bg-[#121212] text-[12px] leading-4 text-[#f5f5f4] shadow-2xl pointer-events-none"
      style={{
        left: tooltip.value.left,
        top: tooltip.value.top,
        bottom: tooltip.value.bottom,
        transform: "translateX(-50%)",
        zIndex: OUTPUT_PREVIEW_Z_INDEX,
        border: "1px solid rgba(255,255,255,0.08)",
        fontFamily: "Inter, system-ui, sans-serif",
      }}
    >
      {tooltip.value.text}
    </div>,
    shadowRoot,
  );
};
