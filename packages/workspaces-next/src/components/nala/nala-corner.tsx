import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { NALA_FRAME_URL, NALA_HIDDEN_KEY, NALA_MENU_EDGE_PX } from "@/constants";
import { useGoToView } from "@/hooks/use-go-to-view";
import type { NalaCommand } from "./nala-types";

// Nala, Josbert's cat, lives in the bottom-left corner. Her engine is the desktop app's (~/root/personal/nala), served
// at /nala/ by vite.config.ts and run in an iframe. The iframe only takes the mouse while the pointer is over her: the
// rest of the time clicks go through to the app and we pass it the pointer so she keeps following it.
interface MenuAt {
  x: number;
  y: number;
}

interface MenuItem {
  label: string;
  cmd: NalaCommand;
}

const MENU: Array<MenuItem | null> = [
  { label: "Soltar una mariposa", cmd: { type: "butterfly" } },
  { label: "Que pase un pajarito", cmd: { type: "bird" } },
  null,
  { label: "Que venga", cmd: { type: "come" } },
  { label: "Que duerma", cmd: { type: "sleep" } },
  { label: "Dejarla en paz", cmd: { type: "free" } },
];

const readHidden = () => {
  try {
    return localStorage.getItem(NALA_HIDDEN_KEY) === "1";
  } catch {
    return false;
  }
};

export const NalaCorner = () => {
  const [isHidden, setIsHidden] = useState(readHidden);
  const [isOver, setIsOver] = useState(false);
  const [menu, setMenu] = useState<MenuAt | null>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const goToView = useGoToView();

  const post = (message: Record<string, unknown>) => frameRef.current?.contentWindow?.postMessage({ nala: true, ...message }, "*");

  const setHidden = (hidden: boolean) => {
    setIsHidden(hidden);
    setMenu(null);
    try {
      localStorage.setItem(NALA_HIDDEN_KEY, hidden ? "1" : "0");
    } catch {}
  };

  useEffect(() => {
    if (isHidden) return;
    const onMessage = (event: MessageEvent) => {
      const frame = frameRef.current;
      if (!frame || event.source !== frame.contentWindow || event.data?.nala !== true) return;
      if (event.data.type === "hit") setIsOver(Boolean(event.data.on));
      if (event.data.type === "menu") {
        const box = frame.getBoundingClientRect();
        setMenu({ x: box.left + event.data.x, y: box.top + event.data.y });
      }
    };
    let frameId = 0;
    const onPointerMove = (event: PointerEvent) => {
      if (frameId) return;
      const { clientX, clientY } = event;
      frameId = requestAnimationFrame(() => {
        frameId = 0;
        const box = frameRef.current?.getBoundingClientRect();
        if (box) post({ type: "pointer", x: clientX - box.left, y: clientY - box.top });
      });
    };
    window.addEventListener("message", onMessage);
    window.addEventListener("pointermove", onPointerMove);
    return () => {
      window.removeEventListener("message", onMessage);
      window.removeEventListener("pointermove", onPointerMove);
      cancelAnimationFrame(frameId);
    };
  }, [isHidden]);

  useLayoutEffect(() => {
    const element = menuRef.current;
    if (!element || !menu) return;
    element.style.left = `${Math.min(menu.x, window.innerWidth - element.offsetWidth - NALA_MENU_EDGE_PX)}px`;
    element.style.top = `${Math.max(NALA_MENU_EDGE_PX, Math.min(menu.y, window.innerHeight - element.offsetHeight - NALA_MENU_EDGE_PX))}px`;
  }, [menu]);

  useEffect(() => {
    if (!menu) return;
    const closeOnOutside = (event: PointerEvent) => {
      if (!(event.target instanceof Node && menuRef.current?.contains(event.target))) setMenu(null);
    };
    const closeOnEscape = (event: KeyboardEvent) => event.key === "Escape" && setMenu(null);
    // The right click that opened it happened inside the iframe, so the next pointerdown out here is a real outside one.
    document.addEventListener("pointerdown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    const closeOnBlur = () => setMenu(null);
    window.addEventListener("blur", closeOnBlur);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
      window.removeEventListener("blur", closeOnBlur);
    };
  }, [menu]);

  const openPage = () => {
    setMenu(null);
    void goToView("nala");
  };

  const run = (cmd: NalaCommand) => {
    setMenu(null);
    post({ type: "command", cmd });
  };

  if (isHidden) {
    return createPortal(
      <button type="button" className="nala-corner-paw" aria-label="Mostrar a Nala" title="Nala" onClick={() => setHidden(false)}>
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="currentColor">
          <ellipse cx="12" cy="16" rx="5" ry="4" />
          <circle cx="6" cy="10" r="2.2" />
          <circle cx="10" cy="6.5" r="2.2" />
          <circle cx="14" cy="6.5" r="2.2" />
          <circle cx="18" cy="10" r="2.2" />
        </svg>
      </button>,
      document.body,
    );
  }

  return createPortal(
    <>
      <iframe ref={frameRef} className="nala-corner" src={NALA_FRAME_URL} title="Nala" data-over={isOver ? "1" : "0"} tabIndex={-1} />
      {menu ? (
        <div ref={menuRef} className="ctx-menu" role="menu">
          <div className="ctx-title">Nala</div>
          <button type="button" role="menuitem" className="ctx-item" onClick={openPage}>
            Su página
          </button>
          <i className="ctx-sep" />
          {MENU.map((item, index) =>
            item ? (
              <button key={item.label} type="button" role="menuitem" className="ctx-item" onClick={() => run(item.cmd)}>
                {item.label}
              </button>
            ) : (
              <i key={`sep-${index}`} className="ctx-sep" />
            ),
          )}
          <i className="ctx-sep" />
          <button type="button" role="menuitem" className="ctx-item" onClick={() => setHidden(true)}>
            Esconderla
          </button>
        </div>
      ) : null}
    </>,
    document.body,
  );
};
