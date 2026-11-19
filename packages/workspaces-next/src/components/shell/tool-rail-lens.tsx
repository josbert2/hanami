import { useEffect, useRef, useState } from "react";
import { useSidePanelStore } from "@/components/side-panel/side-panel-store";

// Mochi Lens on any site: type a URL and it opens in a new Chrome tab with the bar already in. The «Lens · Nueva
// pestaña» extension catches /api/mochi-lens/abrir, turns the bar on for that site (before its React loads) and goes
// there; from then on every load of the site brings it, until it's unchecked in the page's right-click menu.
const OPEN_URL = "http://localhost:4360/api/mochi-lens/abrir";

const withProtocol = (raw: string) => (/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);

export const ToolRailLens = () => {
  const previewUrl = useSidePanelStore((state) => state.previewUrl);
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const refRoot = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const close = (event: PointerEvent) => {
      if (!refRoot.current?.contains(event.target as Node)) setIsOpen(false);
    };
    document.addEventListener("pointerdown", close, true);
    return () => document.removeEventListener("pointerdown", close, true);
  }, [isOpen]);

  const toggle = () => {
    if (!isOpen) setDraft(previewUrl);
    setIsOpen(!isOpen);
  };
  const launch = () => {
    const target = draft.trim();
    if (!target) return;
    window.open(`${OPEN_URL}?url=${encodeURIComponent(withProtocol(target))}`, "_blank", "noopener");
    setIsOpen(false);
  };

  const tip = "Mochi Lens en una web";
  return (
    <div ref={refRoot} className="tool-rail-lens">
      <button type="button" className="tool-rail-btn" aria-label={tip} data-tip={isOpen ? undefined : tip} aria-expanded={isOpen} aria-pressed={isOpen} onClick={toggle}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M2 9V6.5C2 4.01 4.01 2 6.5 2H9M15 2H17.5C19.99 2 22 4.01 22 6.5V9M22 16V17.5C22 19.99 19.99 22 17.5 22H16M9 22H6.5C4.01 22 2 19.99 2 17.5V15" />
          <path d="M17 9.5V14.5C17 16.5 16 17.5 14 17.5H10C8 17.5 7 16.5 7 14.5V9.5C7 7.5 8 6.5 10 6.5H14C16 6.5 17 7.5 17 9.5Z" />
          <path d="M19 12H5" />
        </svg>
      </button>
      {isOpen ? (
        <form
          className="tool-rail-lens-pop"
          onSubmit={(event) => {
            event.preventDefault();
            launch();
          }}
        >
          <span className="tool-rail-lens-title">Mochi Lens en una web</span>
          <input
            autoFocus
            value={draft}
            placeholder="https://el-sitio.com"
            aria-label="Dirección del sitio"
            onChange={(event) => setDraft(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") setIsOpen(false);
            }}
          />
          <p>Se abre en Chrome con la barra puesta antes que su React. Necesita la extensión «Lens · Nueva pestaña».</p>
          <button type="submit" disabled={!draft.trim()}>
            Abrir con Mochi Lens
          </button>
        </form>
      ) : null}
    </div>
  );
};
