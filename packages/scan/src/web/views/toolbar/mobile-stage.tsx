import { signal } from "@preact/signals";
import { useEffect, useRef, useState } from "preact/hooks";
import { createPortal } from "preact/compat";
import { REACT_SCAN_ROOT_ID, WORKING_OVERLAY_Z_INDEX } from "~web/constants";
import { createAnnotation } from "~web/utils/agentation-server";

// Modo móvil de la isla (mockups/manual-20261020-lens-modo-movil-variantes, Variante 3 · Escenario con reglas): the
// same tab becomes a measured stage. The page loads again inside a phone-sized same-origin iframe (the toolbar stays
// out of it), devices are tabs, a pixel ruler sits over the phone and what spills past its width is marked in red and
// listed with its selector, component and how many pixels it overflows. Console errors of the phone page, an inspector
// and «Anotar a Claude» complete it; «Escritorio» (or Esc) goes back.
// Kept per tab (sessionStorage): a reload comes back to the same phone, device and orientation.
const STAGE_STORAGE_KEY = "lens-mobile-stage";
interface SavedStage {
  isOpen: boolean;
  deviceId: string;
  isRotated: boolean;
}
const readSavedStage = (): SavedStage => {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STAGE_STORAGE_KEY) ?? "null") as Partial<SavedStage> | null;
    return { isOpen: saved?.isOpen === true, deviceId: typeof saved?.deviceId === "string" ? saved.deviceId : "", isRotated: saved?.isRotated === true };
  } catch {
    return { isOpen: false, deviceId: "", isRotated: false };
  }
};
const saveStage = (changes: Partial<SavedStage>) => {
  try {
    sessionStorage.setItem(STAGE_STORAGE_KEY, JSON.stringify({ ...readSavedStage(), ...changes }));
  } catch {}
};

export const signalIsMobileStageOpen = /* @__PURE__ */ signal(readSavedStage().isOpen);
signalIsMobileStageOpen.subscribe((isOpen) => saveStage({ isOpen }));

interface Device {
  id: string;
  label: string;
  width: number;
  height: number;
}

const DEVICES: Device[] = [
  { id: "iphone-15", label: "iPhone 15", width: 390, height: 844 },
  { id: "pixel-8", label: "Pixel 8", width: 412, height: 915 },
  { id: "galaxy-s24", label: "Galaxy S24", width: 360, height: 780 },
  { id: "ipad-mini", label: "iPad mini", width: 744, height: 1133 },
];

interface Overflow {
  id: number;
  selector: string;
  component: string;
  over: number;
  box: { left: number; top: number; width: number; height: number };
}

interface ConsoleEntry {
  id: number;
  kind: "error" | "warn";
  text: string;
}

interface Picked {
  selector: string;
  component: string;
  width: number;
  height: number;
}

const STAGE_Z_INDEX = WORKING_OVERLAY_Z_INDEX - 10;
const TOP_ROOM_PX = 64;
const SIDE_PANEL_PX = 300;
const RULER_PX = 26;
const PHONE_BEZEL_PX = 10;
const SCAN_EVERY_MS = 1500;
const OVERFLOWS_MAX = 20;
const CONSOLE_MAX = 60;
const SCROLLING = /(auto|scroll|hidden|clip)/;

const selectorOf = (element: Element) => {
  const id = element.id ? `#${element.id}` : "";
  const classes = Array.from(element.classList).filter((name) => !/[:[\]/]/.test(name)).slice(0, 2).map((name) => `.${name}`).join("");
  return `${element.tagName.toLowerCase()}${id}${classes}`;
};

// The nearest React component that owns a host element, read from the fiber React leaves on it.
const componentOf = (element: Element) => {
  const key = Object.keys(element).find((name) => name.startsWith("__reactFiber$"));
  let fiber = key ? (element as unknown as Record<string, { type?: unknown; return?: unknown } | undefined>)[key] : undefined;
  while (fiber) {
    const type = fiber.type as { displayName?: string; name?: string } | string | undefined;
    if (typeof type === "function" || (type && typeof type === "object")) {
      const name = (type as { displayName?: string; name?: string }).displayName ?? (type as { name?: string }).name;
      if (name) return `<${name}>`;
    }
    fiber = fiber.return as typeof fiber;
  }
  return "";
};

const isInsideScroller = (element: Element, view: Window) => {
  for (let parent = element.parentElement; parent && parent !== view.document.body; parent = parent.parentElement) {
    if (SCROLLING.test(view.getComputedStyle(parent).overflowX)) return true;
  }
  return false;
};

// What spills past the phone's width, by its cause: an element that overflows while its parent doesn't.
const findOverflows = (view: Window, width: number): Overflow[] => {
  const found: Overflow[] = [];
  const all = view.document.body?.querySelectorAll("*") ?? [];
  let id = 0;
  for (const element of Array.from(all)) {
    if (found.length >= OVERFLOWS_MAX) break;
    const rect = element.getBoundingClientRect();
    if (!rect.width || !rect.height) continue;
    if (rect.right <= width + 1 && rect.left >= -1) continue;
    const parentRect = element.parentElement?.getBoundingClientRect();
    if (parentRect && (parentRect.right > width + 1 || parentRect.left < -1) && element.parentElement !== view.document.body) continue;
    if (isInsideScroller(element, view)) continue;
    // Decorative layers (blobs, glows) that can't be touched overflow on purpose.
    if (view.getComputedStyle(element).pointerEvents === "none" || element.closest("[aria-hidden='true']")) continue;
    id += 1;
    found.push({
      id,
      selector: selectorOf(element),
      component: componentOf(element),
      over: Math.round(Math.max(rect.right - width, -rect.left)),
      box: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
    });
  }
  return found.sort((first, second) => second.over - first.over);
};

const STYLES = `
.lms { position: fixed; inset: 0; z-index: ${STAGE_Z_INDEX}; display: grid; grid-template-columns: ${SIDE_PANEL_PX}px 1fr ${SIDE_PANEL_PX}px; gap: 20px; padding: ${TOP_ROOM_PX}px 20px 20px; background: #0c0c0c; color: #ededed; font: 13px/1.45 Inter, ui-sans-serif, system-ui, sans-serif; }
.lms * { box-sizing: border-box; }
.lms-panel { min-height: 0; overflow: auto; display: flex; flex-direction: column; gap: 10px; padding: 14px; border-radius: 26px; background: #161616; box-shadow: inset 0 0 0 1px #262626; corner-shape: superellipse(2); }
.lms-panel h3 { margin: 0; display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 600; }
.lms-count { min-width: 18px; height: 18px; padding: 0 6px; border-radius: 99px; background: #2a2a2c; color: #c4c4c6; font-size: 11px; display: inline-grid; place-items: center; font-variant-numeric: tabular-nums; }
.lms-count.is-bad { background: #f2555a26; color: #ff8f93; }
.lms-hint { margin: 0; color: #8e8e93; font-size: 12px; }
.lms-item { display: grid; gap: 2px; padding: 9px 10px; border-radius: 16px; background: #1d1d1d; box-shadow: inset 0 0 0 1px #262626; cursor: pointer; corner-shape: superellipse(2); text-align: left; color: inherit; border: 0; font: inherit; }
.lms-item:hover, .lms-item.is-on { box-shadow: inset 0 0 0 1px #f2555a80; }
.lms-item code { font: 500 12px ui-monospace, monospace; color: #ededed; }
.lms-item span { color: #8e8e93; font-size: 11.5px; }
.lms-item b { justify-self: start; margin-top: 2px; padding: 0 7px; border-radius: 99px; background: #f2555a26; color: #ff8f93; font-size: 11px; font-variant-numeric: tabular-nums; }
.lms-btn { display: inline-flex; align-items: center; justify-content: center; gap: 7px; height: 36px; padding: 0 14px; border: 0; border-radius: 18px; background: #262628; color: #ededed; font: 500 12.5px Inter, ui-sans-serif, system-ui, sans-serif; cursor: pointer; corner-shape: superellipse(2); }
.lms-btn:hover { background: #303033; }
.lms-btn.is-primary { background: #ededed; color: #141414; }
.lms-btn.is-on { background: #8e61e333; color: #cdb8ff; }
.lms-btn:disabled { opacity: 0.45; cursor: default; }
.lms-center { min-width: 0; min-height: 0; display: flex; flex-direction: column; align-items: center; gap: 12px; }
.lms-tabs { display: flex; gap: 4px; padding: 4px; border-radius: 18px; background: #161616; box-shadow: inset 0 0 0 1px #262626; corner-shape: superellipse(2); }
.lms-tab { height: 30px; padding: 0 12px; border: 0; border-radius: 14px; background: none; color: #8e8e93; font: 500 12.5px Inter, ui-sans-serif, system-ui, sans-serif; cursor: pointer; corner-shape: superellipse(2); }
.lms-tab em { margin-left: 6px; font-style: normal; color: #5f5f64; font-variant-numeric: tabular-nums; }
.lms-tab.is-on { background: #262628; color: #ededed; }
.lms-tab.is-on em { color: #8e8e93; }
.lms-stage { position: relative; flex: 1; min-height: 0; width: 100%; display: flex; justify-content: center; }
.lms-scaled { position: absolute; top: 0; transform-origin: top center; }
.lms-ruler { position: relative; height: ${RULER_PX}px; margin-left: ${PHONE_BEZEL_PX}px; color: #6e6e73; font: 10px ui-monospace, monospace; }
.lms-ruler i { position: absolute; bottom: 0; width: 1px; background: #3a3a3c; }
.lms-ruler span { position: absolute; top: 0; transform: translateX(-50%); font-variant-numeric: tabular-nums; }
.lms-ruler .is-over { position: absolute; bottom: 0; height: 4px; border-radius: 2px; background: #f2555a; }
.lms-ruler .is-over-label { color: #ff8f93; }
.lms-phone { position: relative; padding: ${PHONE_BEZEL_PX}px; border-radius: 54px; background: #050505; box-shadow: 0 0 0 1px #2a2a2c, 0 40px 80px -30px rgb(0 0 0 / 0.8); corner-shape: superellipse(2); }
.lms-screen { position: relative; overflow: hidden; border-radius: 44px; background: #fff; corner-shape: superellipse(2); }
.lms-screen iframe { display: block; border: 0; background: #fff; }
.lms-marks { position: absolute; inset: 0; pointer-events: none; }
.lms-mark { position: absolute; outline: 2px solid #f2555a; outline-offset: -1px; background: #f2555a14; }
.lms-mark b { position: absolute; top: -18px; right: 0; padding: 0 6px; border-radius: 6px; background: #f2555a; color: #fff; font: 600 10.5px Inter, ui-sans-serif, sans-serif; white-space: nowrap; }
.lms-pick { position: absolute; outline: 2px solid #8e61e3; outline-offset: -1px; background: #8e61e31a; pointer-events: none; }
.lms-log { display: grid; gap: 6px; }
.lms-log div { padding: 8px 10px; border-radius: 12px; background: #1d1d1d; font: 11.5px/1.45 ui-monospace, monospace; white-space: pre-wrap; word-break: break-word; }
.lms-log .is-error { box-shadow: inset 2px 0 0 #f2555a; }
.lms-log .is-warn { box-shadow: inset 2px 0 0 #f5b942; }
.lms-row { display: flex; flex-wrap: wrap; gap: 6px; }
.lms-sep { height: 1px; background: #262626; margin: 4px 0; }
`;

// Portalled to the toolbar's shadow root, like the island: inside the widget it would sit in a hidden, transformed box.
export const MobileStage = () => {
  if (!signalIsMobileStageOpen.value) return null;
  const shadowRoot = document.getElementById(REACT_SCAN_ROOT_ID)?.shadowRoot;
  if (!shadowRoot) return null;
  return createPortal(<MobileStageOpen />, shadowRoot);
};

const MobileStageOpen = () => {
  const [deviceId, setDeviceId] = useState(() => {
    const saved = readSavedStage().deviceId;
    return DEVICES.some((item) => item.id === saved) ? saved : DEVICES[0].id;
  });
  const [isRotated, setIsRotated] = useState(() => readSavedStage().isRotated);
  useEffect(() => saveStage({ deviceId, isRotated }), [deviceId, isRotated]);
  const [overflows, setOverflows] = useState<Overflow[]>([]);
  const [hovered, setHovered] = useState<number | null>(null);
  const [logs, setLogs] = useState<ConsoleEntry[]>([]);
  const [isConsoleOpen, setIsConsoleOpen] = useState(false);
  const [isInspecting, setIsInspecting] = useState(false);
  const [hoverBox, setHoverBox] = useState<Overflow["box"] | null>(null);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [note, setNote] = useState("");
  const [scale, setScale] = useState(1);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const logId = useRef(0);
  const device = DEVICES.find((item) => item.id === deviceId) ?? DEVICES[0];
  const width = isRotated ? device.height : device.width;
  const height = isRotated ? device.width : device.height;

  // Esc goes back to the desktop; the page under the stage doesn't scroll meanwhile.
  useEffect(() => {
    const close = (event: KeyboardEvent) => event.key === "Escape" && !isInspecting && (signalIsMobileStageOpen.value = false);
    const previous = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    window.addEventListener("keydown", close);
    return () => {
      document.documentElement.style.overflow = previous;
      window.removeEventListener("keydown", close);
    };
  }, [isInspecting]);

  // The phone fits the stage's height (and width), never bigger than 1:1.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const fit = () => {
      const roomHeight = stage.clientHeight;
      const roomWidth = stage.clientWidth;
      const totalHeight = height + PHONE_BEZEL_PX * 2 + RULER_PX;
      const totalWidth = width + PHONE_BEZEL_PX * 2;
      setScale(Math.min(1, roomHeight / totalHeight, roomWidth / totalWidth));
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [width, height]);

  // Measures the phone page again and again: content loads, scrolls and changes.
  useEffect(() => {
    const scan = () => {
      const view = frameRef.current?.contentWindow;
      if (!view?.document?.body) return;
      try {
        setOverflows(findOverflows(view, width));
      } catch {
        setOverflows([]);
      }
    };
    scan();
    const timer = window.setInterval(scan, SCAN_EVERY_MS);
    return () => window.clearInterval(timer);
  }, [width]);

  const pushLog = (kind: ConsoleEntry["kind"], text: string) => {
    logId.current += 1;
    const id = logId.current;
    setLogs((current) => [...current.slice(-(CONSOLE_MAX - 1)), { id, kind, text }]);
  };

  // The phone page's console errors and warnings, plus uncaught errors and rejections.
  const onFrameLoad = () => {
    const view = frameRef.current?.contentWindow as (Window & { console: Console }) | null | undefined;
    if (!view) return;
    setLogs([]);
    const original = { error: view.console.error.bind(view.console), warn: view.console.warn.bind(view.console) };
    const describe = (parts: unknown[]) => parts.map((part) => (part instanceof Error ? `${part.name}: ${part.message}` : typeof part === "string" ? part : (() => { try { return JSON.stringify(part); } catch { return String(part); } })())).join(" ").slice(0, 600);
    view.console.error = (...parts: unknown[]) => {
      pushLog("error", describe(parts));
      original.error(...parts);
    };
    view.console.warn = (...parts: unknown[]) => {
      pushLog("warn", describe(parts));
      original.warn(...parts);
    };
    view.addEventListener("error", (event) => pushLog("error", event.message || "Error sin mensaje"));
    view.addEventListener("unhandledrejection", (event) => pushLog("error", `Promesa rechazada: ${describe([event.reason])}`));
    view.document.documentElement.style.overflowX = "auto";
  };

  // Inspecting: hover outlines an element of the phone page, a click picks it (selector, component, size).
  useEffect(() => {
    const view = frameRef.current?.contentWindow;
    if (!isInspecting || !view) {
      setHoverBox(null);
      return;
    }
    const onMove = (event: MouseEvent) => {
      const target = event.target as Element | null;
      if (!target?.getBoundingClientRect) return;
      const rect = target.getBoundingClientRect();
      setHoverBox({ left: rect.left, top: rect.top, width: rect.width, height: rect.height });
    };
    const onClick = (event: MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();
      const target = event.target as Element | null;
      if (!target) return;
      const rect = target.getBoundingClientRect();
      setPicked({ selector: selectorOf(target), component: componentOf(target), width: Math.round(rect.width), height: Math.round(rect.height) });
      setIsInspecting(false);
    };
    view.addEventListener("mousemove", onMove, true);
    view.addEventListener("click", onClick, true);
    return () => {
      view.removeEventListener("mousemove", onMove, true);
      view.removeEventListener("click", onClick, true);
    };
  }, [isInspecting]);

  const annotate = async (comment: string, element: string) => {
    setNote("Mandando a Claude…");
    try {
      await createAnnotation({ comment, element, elementPath: element, attributes: { viewport: `${width}x${height}`, device: device.label, url: window.location.href } });
      setNote("Listo: quedó anotado para la sesión.");
    } catch {
      setNote("No se pudo anotar: ¿está corriendo Agentation (:4747)?");
    }
  };
  const annotateOverflows = () =>
    annotate(
      `En móvil (${device.label}, ${width} px) se salen ${overflows.length} ${overflows.length === 1 ? "elemento" : "elementos"} del ancho:\n${overflows.map((item) => `- ${item.selector}${item.component ? ` ${item.component}` : ""}: +${item.over} px`).join("\n")}\nArréglalo para que nada pase de ${width} px (sin scroll horizontal).`,
      overflows[0]?.selector ?? "body",
    );

  const maxOver = overflows.reduce((most, item) => Math.max(most, item.over), 0);
  const ticks = Array.from({ length: Math.floor(width / 10) + 1 }, (_, index) => index * 10);

  return (
    <div className="lms" role="dialog" aria-label={`Vista móvil: ${device.label}`}>
      <style>{STYLES}</style>

      <aside className="lms-panel" aria-label="Desborde">
        <h3>
          Desborde <span className={overflows.length ? "lms-count is-bad" : "lms-count"}>{overflows.length}</span>
        </h3>
        <p className="lms-hint">Marcado en rojo lo que pasa de {width} px. Lo que vive dentro de un contenedor con scroll no cuenta.</p>
        {overflows.length ? (
          overflows.map((item) => (
            <button key={item.id} type="button" className={hovered === item.id ? "lms-item is-on" : "lms-item"} onMouseEnter={() => setHovered(item.id)} onMouseLeave={() => setHovered(null)} onClick={() => {
              const view = frameRef.current?.contentWindow;
              view?.scrollTo({ top: view.scrollY + item.box.top - 80, behavior: "smooth" });
            }}>
              <code>{item.selector}</code>
              {item.component ? <span>{item.component}</span> : null}
              <b>+{item.over} px</b>
            </button>
          ))
        ) : (
          <p className="lms-hint">Nada se sale del ancho en esta parte de la página. Baja por el teléfono para revisar el resto.</p>
        )}
        {overflows.length ? (
          <button type="button" className="lms-btn is-primary" onClick={() => void annotateOverflows()}>
            Anotar {overflows.length === 1 ? "este" : `los ${overflows.length}`} a Claude
          </button>
        ) : null}
        {note ? <p className="lms-hint">{note}</p> : null}
      </aside>

      <div className="lms-center">
        <div className="lms-tabs" role="tablist" aria-label="Dispositivo">
          {DEVICES.map((item) => (
            <button key={item.id} type="button" role="tab" aria-selected={item.id === deviceId} className={item.id === deviceId ? "lms-tab is-on" : "lms-tab"} onClick={() => setDeviceId(item.id)}>
              {item.label}
              <em>{isRotated ? item.height : item.width}</em>
            </button>
          ))}
          <button type="button" className={isRotated ? "lms-tab is-on" : "lms-tab"} aria-pressed={isRotated} title="Girar" onClick={() => setIsRotated((value) => !value)}>
            Girar
          </button>
        </div>
        <div className="lms-stage" ref={stageRef}>
          <div className="lms-scaled" style={{ transform: `scale(${scale})`, width: width + PHONE_BEZEL_PX * 2 }}>
            <div className="lms-ruler" style={{ width: width + maxOver }} aria-hidden="true">
              {ticks.map((tick) => (
                <i key={tick} style={{ left: tick, height: tick % 100 === 0 ? 10 : tick % 50 === 0 ? 7 : 4 }} />
              ))}
              {[0, 100, 200, 300, 400, 500, 600, 700].filter((tick) => tick < width - 30).map((tick) => (
                <span key={tick} style={{ left: tick }}>{tick}</span>
              ))}
              <span style={{ left: width }}>{width}</span>
              {maxOver ? <div className="is-over" style={{ left: width, width: maxOver }} /> : null}
              {maxOver ? <span className="is-over-label" style={{ left: width + maxOver + 18 }}>+{maxOver}</span> : null}
            </div>
            <div className="lms-phone">
              <div className="lms-screen" style={{ width, height }}>
                <iframe ref={frameRef} title={`La página en ${device.label}`} src={window.location.href} style={{ width, height }} onLoad={onFrameLoad} />
                <div className="lms-marks">
                  {overflows.map((item) => (
                    <div key={item.id} className="lms-mark" style={{ left: item.box.left, top: item.box.top, width: Math.min(item.box.width, width - item.box.left), height: item.box.height, outlineWidth: hovered === item.id ? 3 : 2 }}>
                      <b>+{item.over} px</b>
                    </div>
                  ))}
                  {hoverBox ? <div className="lms-pick" style={hoverBox} /> : null}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <aside className="lms-panel" aria-label="Herramientas">
        <div className="lms-row">
          <button type="button" className={isInspecting ? "lms-btn is-on" : "lms-btn"} aria-pressed={isInspecting} onClick={() => setIsInspecting((value) => !value)}>
            {isInspecting ? "Toca un elemento…" : "Inspeccionar"}
          </button>
          <button type="button" className={isConsoleOpen ? "lms-btn is-on" : "lms-btn"} aria-pressed={isConsoleOpen} onClick={() => setIsConsoleOpen((value) => !value)}>
            Consola <span className={logs.some((entry) => entry.kind === "error") ? "lms-count is-bad" : "lms-count"}>{logs.length}</span>
          </button>
          <button type="button" className="lms-btn" onClick={() => frameRef.current?.contentWindow?.location.reload()}>
            Recargar
          </button>
          <button type="button" className="lms-btn" onClick={() => (signalIsMobileStageOpen.value = false)} title="Volver a escritorio (Esc)">
            Escritorio
          </button>
        </div>
        {picked ? (
          <>
            <div className="lms-sep" />
            <h3>Elemento</h3>
            <div className="lms-item" style={{ cursor: "default" }}>
              <code>{picked.selector}</code>
              {picked.component ? <span>{picked.component}</span> : null}
              <span>
                {picked.width} × {picked.height} px
              </span>
            </div>
            <button type="button" className="lms-btn" onClick={() => void annotate(`En móvil (${device.label}, ${width} px), revisa este elemento: ${picked.selector}${picked.component ? ` ${picked.component}` : ""} (${picked.width}×${picked.height} px).`, picked.selector)}>
              Anotar este elemento
            </button>
          </>
        ) : null}
        {isConsoleOpen ? (
          <>
            <div className="lms-sep" />
            <h3>Consola del teléfono</h3>
            {logs.length ? (
              <div className="lms-log">
                {logs.map((entry) => (
                  <div key={entry.id} className={entry.kind === "error" ? "is-error" : "is-warn"}>
                    {entry.text}
                  </div>
                ))}
              </div>
            ) : (
              <p className="lms-hint">Sin errores ni avisos desde que cargó la página.</p>
            )}
          </>
        ) : null}
        <div className="lms-sep" />
        <p className="lms-hint">La red y la CPU lentas, y los bugs propios de Safari, siguen en el mobile-lab: aquí es tu Chrome con otro ancho.</p>
      </aside>
    </div>
  );
};
