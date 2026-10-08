import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { frameUrl } from "./studio-queries";
import { usePins, useStudioStore, useViewing } from "./studio-store";
import type { CanvasView, Studio, StudioFrame, StudioPin } from "./studio-types";

const FRAME_GAP = 120;
const FRAME_MIN_HEIGHT = 480;
const FRAME_MAX_HEIGHT = 6000;
const FIT_PADDING = 48;
const SCALE_RANGE: [number, number] = [0.08, 2];
const WHEEL_ZOOM_SPEED = 0.0018;
const MARK_STYLE_ID = "lens-studio-mark";
const MARK_CSS = "[data-lens-hover]{outline:2px solid #6d5efc !important;outline-offset:2px !important;cursor:crosshair !important}";

// The frame's nodes come from another window, so `instanceof Element` (this window's class) is always false.
const asElement = (target: EventTarget | null) => (target && (target as Node).nodeType === Node.ELEMENT_NODE ? (target as Element) : null);

const clampScale = (scale: number) => Math.min(SCALE_RANGE[1], Math.max(SCALE_RANGE[0], scale));

// A short, readable path to the clicked element: enough for Claude to find it in the HTML it wrote.
const describeElement = (element: Element) => {
  const parts: string[] = [];
  let current: Element | null = element;
  while (current && current.tagName !== "BODY" && parts.length < 4) {
    const tag = current.tagName.toLowerCase();
    if (current.id) {
      parts.unshift(`${tag}#${current.id}`);
      break;
    }
    const classes = [...current.classList].slice(0, 2).map((name) => `.${name}`).join("");
    parts.unshift(`${tag}${classes}`);
    current = current.parentElement;
  }
  return parts.join(" > ");
};

interface FrameProps {
  studio: Studio;
  frame: StudioFrame;
  left: number;
  version: number | null;
  /** Over the frame's name: which round it shows (only when it isn't plainly the current one). */
  caption: string;
  isMarking: boolean;
  isFavorite: boolean;
  onHeight: (file: string, height: number) => void;
  onToggleFavorite: (file: string) => void;
  onImplement: (file: string) => void;
}

const Frame = ({ studio, frame, left, version, caption, isMarking, isFavorite, onHeight, onToggleFavorite, onImplement }: FrameProps) => {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(FRAME_MIN_HEIGHT);
  const [width, setWidth] = useState(frame.width);
  const pins = usePins(studio.id).filter((pin) => pin.file === frame.file);
  const { addPin, updatePin, removePin } = useStudioStore.getState();
  const [editingPinId, setEditingPinId] = useState<string | null>(null);
  const [loads, setLoads] = useState(0);
  const src = frame.ready ? frameUrl(studio.id, frame.file, version, version ? null : frame.updatedAt) : null;

  const measure = useCallback(() => {
    const document = iframeRef.current?.contentDocument;
    if (!document?.body) return;
    const next = Math.min(FRAME_MAX_HEIGHT, Math.max(FRAME_MIN_HEIGHT, document.documentElement.scrollHeight));
    setHeight(next);
    setWidth(Math.max(frame.width, document.documentElement.scrollWidth));
    onHeight(frame.file, next);
  }, [frame.file, onHeight]);

  // Marking: hover outlines the element under the pointer, a click drops a pin there (the frame is same origin).
  useEffect(() => {
    const document = iframeRef.current?.contentDocument;
    if (!document?.body || !isMarking || version) return;
    let style = document.getElementById(MARK_STYLE_ID);
    if (!style) {
      style = document.createElement("style");
      style.id = MARK_STYLE_ID;
      style.textContent = MARK_CSS;
      document.head.append(style);
    }
    let hovered: Element | null = null;
    const onOver = (event: MouseEvent) => {
      hovered?.removeAttribute("data-lens-hover");
      hovered = asElement(event.target);
      hovered?.setAttribute("data-lens-hover", "");
    };
    const onClick = (event: MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();
      const element = asElement(event.target);
      if (!element) return;
      const pin: StudioPin = {
        id: crypto.randomUUID(),
        file: frame.file,
        selector: describeElement(element),
        text: (element.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 120),
        note: "",
        x: event.clientX,
        y: event.clientY + document.documentElement.scrollTop,
      };
      addPin(studio.id, pin);
      setEditingPinId(pin.id);
    };
    document.addEventListener("mouseover", onOver);
    document.addEventListener("click", onClick, true);
    return () => {
      hovered?.removeAttribute("data-lens-hover");
      document.removeEventListener("mouseover", onOver);
      document.removeEventListener("click", onClick, true);
      style?.remove();
    };
  }, [isMarking, version, loads, studio.id, frame.file]);

  return (
    <div className="sx-frame" style={{ left, width }}>
      <div className="sx-frame-head">
        <span className="sx-frame-label">{frame.label}</span>
        {caption && <span className={`sx-frame-caption${version ? " is-old" : ""}`}>{caption}</span>}
        <span className="sx-frame-meta">{frame.width} px</span>
        <span className="sx-spacer" />
        <button type="button" className="sx-frame-tool" aria-pressed={isFavorite} title="Favorita" onClick={() => onToggleFavorite(frame.file)}>
          {isFavorite ? "★" : "☆"}
        </button>
        {src && (
          <a className="sx-frame-tool" href={src} target="_blank" rel="noreferrer" title="Abrir en pestaña nueva">
            Abrir
          </a>
        )}
        {frame.ready && !version && (
          <button type="button" className="sx-frame-tool" title="Implementarla en el proyecto (sesión nueva)" onClick={() => onImplement(frame.file)}>
            A código
          </button>
        )}
      </div>
      <div className="sx-frame-body" style={{ height }}>
        {src ? <iframe ref={iframeRef} src={src} title={frame.label} onLoad={() => {
              measure();
              setLoads((count) => count + 1);
            }} style={{ width, height }} /> : <div className="sx-frame-wait">Claude está armando este marco…</div>}
        {!isMarking && <div className="sx-frame-shield" />}
        {!version &&
          pins.map((pin, index) => (
            <div key={pin.id} className="sx-pin" style={{ left: pin.x, top: pin.y }}>
              <button type="button" className="sx-pin-dot" onClick={() => setEditingPinId(editingPinId === pin.id ? null : pin.id)}>
                {index + 1}
              </button>
              {editingPinId === pin.id && (
                <form
                  className="sx-pin-note"
                  onSubmit={(event) => {
                    event.preventDefault();
                    setEditingPinId(null);
                  }}
                >
                  <span className="sx-pin-target">{pin.text || pin.selector}</span>
                  <input autoFocus className="sx-input" placeholder="Qué cambiar aquí" value={pin.note} onChange={(event) => updatePin(studio.id, pin.id, event.target.value)} />
                  <div className="sx-row">
                    <button type="button" className="sx-link" onClick={() => removePin(studio.id, pin.id)}>
                      Quitar
                    </button>
                    <span className="sx-spacer" />
                    <button type="submit" className="sx-button is-primary">
                      Listo
                    </button>
                  </div>
                </form>
              )}
            </div>
          ))}
      </div>
    </div>
  );
};

interface StudioCanvasProps {
  studio: Studio;
  onToggleFavorite: (file: string) => void;
  onImplement: (file: string) => void;
}

export const StudioCanvas = ({ studio, onToggleFavorite, onImplement }: StudioCanvasProps) => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<CanvasView>({ x: FIT_PADDING, y: FIT_PADDING, scale: 0.5 });
  const [filter, setFilter] = useState<"all" | "favorites" | string>("all");
  const { version, isComparing } = useViewing(studio.id);
  const viewVersion = useStudioStore((state) => state.view);
  const [isMarking, setIsMarking] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const heightsRef = useRef<Record<string, number>>({});

  const frames = studio.frames.filter((frame) => (filter === "all" ? true : filter === "favorites" ? studio.favorites.includes(frame.file) : frame.file === filter));
  // Comparing puts each frame of the chosen version right before the same frame as it is now.
  const entries = frames.flatMap((frame) => (version && isComparing ? [{ frame, version }, { frame, version: null }] : [{ frame, version }]));
  const lefts: number[] = [];
  let cursor = 0;
  for (const entry of entries) {
    lefts.push(cursor);
    cursor += entry.frame.width + FRAME_GAP;
  }
  const totalWidth = entries.length ? (lefts.at(-1) ?? 0) + (entries.at(-1)?.frame.width ?? 0) : 0;

  const fit = useCallback(() => {
    const viewport = viewportRef.current;
    if (!viewport || !totalWidth) return;
    const tallest = Math.max(FRAME_MIN_HEIGHT, ...frames.map((frame) => heightsRef.current[frame.file] ?? FRAME_MIN_HEIGHT));
    const scale = clampScale(Math.min((viewport.clientWidth - FIT_PADDING * 2) / totalWidth, (viewport.clientHeight - FIT_PADDING * 2) / Math.min(tallest, viewport.clientHeight * 3)));
    setView({ x: (viewport.clientWidth - totalWidth * scale) / 2, y: FIT_PADDING, scale });
  }, [totalWidth, entries.length]);

  useLayoutEffect(fit, [studio.id, filter, isComparing]);

  const zoomAt = (factor: number, clientX?: number, clientY?: number) => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const rect = viewport.getBoundingClientRect();
    const pointX = (clientX ?? rect.left + rect.width / 2) - rect.left;
    const pointY = (clientY ?? rect.top + rect.height / 2) - rect.top;
    setView((current) => {
      const scale = clampScale(current.scale * factor);
      const ratio = scale / current.scale;
      return { scale, x: pointX - (pointX - current.x) * ratio, y: pointY - (pointY - current.y) * ratio };
    });
  };

  // Wheel pans (Ctrl/⌘ + wheel or a pinch zooms), as in Figma. Not passive, so the page itself never scrolls.
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      if (event.ctrlKey || event.metaKey) zoomAt(Math.exp(-event.deltaY * WHEEL_ZOOM_SPEED * (event.deltaMode ? 30 : 1)), event.clientX, event.clientY);
      else setView((current) => ({ ...current, x: current.x - event.deltaX, y: current.y - event.deltaY }));
    };
    viewport.addEventListener("wheel", onWheel, { passive: false });
    return () => viewport.removeEventListener("wheel", onWheel);
  }, []);

  const startPan = (event: React.PointerEvent) => {
    if (event.button !== 0 && event.button !== 1) return;
    if ((event.target as Element).closest(".sx-frame-head, .sx-pin, a, button, input")) return;
    if (isMarking && (event.target as Element).closest(".sx-frame-body")) return;
    const origin = { x: event.clientX, y: event.clientY, viewX: view.x, viewY: view.y };
    setIsPanning(true);
    const onMove = (move: PointerEvent) => setView((current) => ({ ...current, x: origin.viewX + move.clientX - origin.x, y: origin.viewY + move.clientY - origin.y }));
    const onUp = () => {
      setIsPanning(false);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const onHeight = useCallback((file: string, height: number) => {
    heightsRef.current[file] = height;
  }, []);

  return (
    <div className="sx-canvas">
      <div className="sx-toolbar">
        <div className="sx-chips">
          <button type="button" className="sx-chip" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>
            Todas
          </button>
          <button type="button" className="sx-chip" aria-pressed={filter === "favorites"} disabled={!studio.favorites.length} onClick={() => setFilter("favorites")}>
            Favoritas{studio.favorites.length ? ` · ${studio.favorites.length}` : ""}
          </button>
          {studio.frames.map((frame) => (
            <button key={frame.file} type="button" className="sx-chip" aria-pressed={filter === frame.file} onClick={() => setFilter(frame.file)}>
              {frame.label}
            </button>
          ))}
        </div>
        <span className="sx-spacer" />
        {version !== null && (
          <span className="sx-viewing">
            {isComparing ? `Versión ${version} vs. actual` : `Viendo la versión ${version}`}
            <button type="button" className="sx-link" onClick={() => viewVersion(studio.id, { version: null, isComparing: false })}>
              Volver a la actual
            </button>
          </span>
        )}
        <button type="button" className="sx-button" aria-pressed={isMarking} disabled={Boolean(version) && !isComparing} title="Haz click en un elemento de un marco para dejarle una nota" onClick={() => setIsMarking(!isMarking)}>
          {isMarking ? "Marcando" : "Marcar"}
        </button>
        <div className="sx-zoom">
          <button type="button" aria-label="Alejar" onClick={() => zoomAt(1 / 1.2)}>
            −
          </button>
          <button type="button" className="sx-zoom-value" title="Ajustar a la pantalla" onClick={fit}>
            {Math.round(view.scale * 100)}%
          </button>
          <button type="button" aria-label="Acercar" onClick={() => zoomAt(1.2)}>
            +
          </button>
        </div>
      </div>
      <div ref={viewportRef} className={`sx-viewport${isPanning ? " is-panning" : ""}${isMarking ? " is-marking" : ""}`} onPointerDown={startPan}>
        <div className="sx-world" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}>
          {entries.map((entry, index) => (
            <Frame
              key={`${entry.frame.file}-${entry.version ?? "now"}`}
              studio={studio}
              frame={entry.frame}
              left={lefts[index] ?? 0}
              version={entry.version}
              caption={entry.version ? `Versión ${entry.version}` : isComparing ? "Actual" : ""}
              isMarking={isMarking && !entry.version}
              isFavorite={studio.favorites.includes(entry.frame.file)}
              onHeight={onHeight}
              onToggleFavorite={onToggleFavorite}
              onImplement={onImplement}
            />
          ))}
        </div>
        {!frames.length && <p className="sx-empty-canvas">No hay marcos con este filtro.</p>}
      </div>
    </div>
  );
};
