import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { findFrames } from "./frame-tools";

const ARTBOARD_GAP_PX = 120;
const LABEL_SPACE_PX = 34;
const FIT_PADDING_PX = 48;
// The canvas fills the window under the floating panels: fitting leaves room for them (title, recents, dock, composer).
const FIT_INSETS = { top: 120, right: 396, bottom: 96, left: 320 };
const DOT_GAP_PX = 20;
const MIN_ARTBOARD_HEIGHT_PX = 240;
const MAX_ARTBOARD_HEIGHT_PX = 6000;
const MAX_PAGE_HEIGHT_PX = 40_000;
const LABEL_MIN_SCREEN_PX = 170;
const ZOOM_MIN = 0.05;
const ZOOM_MAX = 4;
const ZOOM_STEP = 1.25;
const WHEEL_ZOOM_SPEED = 0.01;
const DRAG_THRESHOLD_PX = 4;
// A mouse wheel notch sends ~100; a trackpad pinch sends a few. Clamped so one notch is a smooth step, not a jump.
const WHEEL_DELTA_MAX = 30;
const FRAME_PADDING_PX = 0;
const NO_SCROLL_STYLE_ID = "mk-artboard-no-scroll";
// An artboard is never a scroll box: the page shows whole and the canvas does the moving.
const NO_SCROLL_CSS = "html,body{overflow:hidden!important;scrollbar-width:none!important}html::-webkit-scrollbar,body::-webkit-scrollbar{display:none!important}";

interface Camera {
  x: number;
  y: number;
  zoom: number;
}

interface ArtboardSize {
  width: number;
  height: number;
  pageWidth: number;
  offsetX: number;
  offsetY: number;
  pageHeight: number;
}

interface ArtboardCanvasProps {
  mockupId: string;
  pageUrl: string;
  pageWidth: number;
  selectedLabel: string | null;
  onSelect: (label: string | null) => void;
  /** Rendered over the selected artboard (or the first one), next to its name: status and versions. */
  boardBar?: ReactNode;
  /** The frame labels found in the page (empty when it has none), for the outline under Recientes. */
  onFrames?: (labels: string[]) => void;
}

const clampZoom = (zoom: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom));
const isTyping = (target: EventTarget | null) => target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

// Every artboard shows the same page: it is downloaded once and handed to all of them as a blob URL, instead of each
// iframe fetching the whole page again (a mockup with many variants was dozens of copies of a 1 MB page). A <base>
// keeps its relative links resolving as if it were the original URL; if the fetch fails the iframes use the URL.
const useSharedPage = (pageUrl: string) => {
  const [shared, setShared] = useState<{ source: string; url: string } | null>(null);
  useEffect(() => {
    let alive = true;
    let blobUrl: string | null = null;
    const base = new URL(pageUrl, window.location.href).href;
    fetch(pageUrl)
      .then((response) => (response.ok ? response.text() : Promise.reject(new Error(String(response.status)))))
      .then((html) => {
        if (!alive) return;
        const tag = `<base href="${base.replace(/"/g, "&quot;")}">`;
        const withBase = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (head) => head + tag) : tag + html;
        blobUrl = URL.createObjectURL(new Blob([withBase], { type: "text/html" }));
        setShared({ source: pageUrl, url: blobUrl });
      })
      .catch(() => alive && setShared({ source: pageUrl, url: pageUrl }));
    return () => {
      alive = false;
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [pageUrl]);
  return shared?.source === pageUrl ? shared.url : null;
};

// One artboard: the mockup page cropped to its frame, like a Figma frame (the whole page when it has no frames).
const Artboard = ({ pageUrl, label, pageWidth, size, onSize }: { pageUrl: string; label: string | null; pageWidth: number; size: ArtboardSize | undefined; onSize: (size: ArtboardSize) => void }) => {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const observerRef = useRef<ResizeObserver | null>(null);
  useEffect(() => () => observerRef.current?.disconnect(), []);
  const measure = () => {
    const doc = frameRef.current?.contentDocument;
    if (!doc?.body) return;
    const root = doc.documentElement;
    const fullWidth = Math.max(pageWidth, root.scrollWidth);
    const pageHeight = Math.min(MAX_PAGE_HEIGHT_PX, Math.max(MIN_ARTBOARD_HEIGHT_PX, root.scrollHeight));
    const frame = label ? findFrames(doc).find((candidate) => candidate.label === label) : undefined;
    if (!frame) return onSize({ width: fullWidth, height: Math.min(MAX_ARTBOARD_HEIGHT_PX, pageHeight), pageWidth: fullWidth, offsetX: 0, offsetY: 0, pageHeight });
    const rects = frame.elements.map((element) => element.getBoundingClientRect());
    const left = Math.min(...rects.map((rect) => rect.left)) - FRAME_PADDING_PX;
    const top = Math.min(...rects.map((rect) => rect.top)) + root.scrollTop - FRAME_PADDING_PX;
    // Content that overflows its block (long text in a fixed-width card) still belongs to the artboard.
    const right = Math.max(...frame.elements.map((element, index) => Math.max(rects[index]?.right ?? 0, (rects[index]?.left ?? 0) + element.scrollWidth))) + FRAME_PADDING_PX;
    const bottom = Math.max(...frame.elements.map((element, index) => Math.max(rects[index]?.bottom ?? 0, (rects[index]?.top ?? 0) + element.scrollHeight))) + root.scrollTop + FRAME_PADDING_PX;
    // The page is shown at its full width (content can be wider than the chosen width); its resize re-measures.
    onSize({ width: Math.max(1, Math.round(right - left)), height: Math.max(1, Math.round(bottom - top)), pageWidth: Math.max(fullWidth, Math.ceil(right)), offsetX: Math.round(left), offsetY: Math.round(top), pageHeight });
  };
  // Measured on load, again once the fonts are in, and whenever the page grows.
  const onLoad = () => {
    const doc = frameRef.current?.contentDocument;
    if (!doc?.body) return;
    if (!doc.getElementById(NO_SCROLL_STYLE_ID)) {
      const style = doc.createElement("style");
      style.id = NO_SCROLL_STYLE_ID;
      style.textContent = NO_SCROLL_CSS;
      doc.head.append(style);
    }
    measure();
    void doc.fonts?.ready.then(measure);
    observerRef.current?.disconnect();
    observerRef.current = new ResizeObserver(() => measure());
    observerRef.current.observe(doc.body);
  };
  return (
    <iframe
      ref={frameRef}
      src={pageUrl}
      title={label ?? "Mockup"}
      tabIndex={-1}
      scrolling="no"
      style={{ width: size?.pageWidth ?? pageWidth, height: size?.pageHeight ?? MAX_ARTBOARD_HEIGHT_PX, transform: size ? `translate(${-size.offsetX}px, ${-size.offsetY}px)` : undefined }}
      onLoad={onLoad}
    />
  );
};

// Lienzo, like Figma or XD: each variant or state of the mockup as its own artboard, side by side on an infinite
// canvas. Wheel or trackpad pans, Ctrl/⌘ + wheel or a pinch zooms around the pointer, Space-drag or the hand tool
// drags, a click selects an artboard and a double click zooms to it. Shift+1 fits everything, Shift+2 the selection.
export const ArtboardCanvas = ({ mockupId, pageUrl, pageWidth, selectedLabel, onSelect, boardBar, onFrames }: ArtboardCanvasProps) => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const frameUrl = useSharedPage(pageUrl);
  const [labels, setLabels] = useState<(string | null)[] | null>(null);
  const [sizes, setSizes] = useState<Record<number, ArtboardSize>>({});
  const [camera, setCamera] = useState<Camera>({ x: 0, y: 0, zoom: 0.4 });
  const [tool, setTool] = useState<"move" | "hand">("move");
  const [isSpaceDown, setIsSpaceDown] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const hasFittedRef = useRef(false);
  const panRef = useRef<{ startX: number; startY: number; cameraX: number; cameraY: number; hasMoved: boolean } | null>(null);
  // A drag that moved the canvas shouldn't also count as a click on what it started over.
  const didDragRef = useRef(false);

  // The frames of the page decide the artboards: one per variant or state, or the whole page when it has none.
  const onProbeLoad = (event: React.SyntheticEvent<HTMLIFrameElement>) => {
    const doc = event.currentTarget.contentDocument;
    if (!doc?.body) return;
    const frames = findFrames(doc);
    setLabels(frames.length ? frames.map((frame) => frame.label) : [null]);
    onFrames?.(frames.map((frame) => frame.label));
  };
  // Another page (another mockup or one of its versions) re-reads the artboards; only another mockup re-frames.
  useEffect(() => {
    setLabels(null);
    setSizes({});
  }, [pageUrl.split("?")[0]]);
  useEffect(() => {
    hasFittedRef.current = false;
  }, [mockupId]);

  // Laid out in a grid close to square (4 → 2 × 2, 6 → 3 × 2), rows as tall as their tallest artboard.
  const sized = (labels ?? []).map((label, index) => ({ label, index, size: sizes[index], width: sizes[index]?.width ?? pageWidth, height: sizes[index]?.height ?? Math.round(pageWidth * 0.66) }));
  const columns = Math.max(1, Math.ceil(Math.sqrt(sized.length)));
  const columnWidths = Array.from({ length: columns }, (_, column) => Math.max(0, ...sized.filter((board) => board.index % columns === column).map((board) => board.width)));
  const rowHeights = Array.from({ length: Math.ceil(sized.length / columns) }, (_, row) => Math.max(0, ...sized.filter((board) => Math.floor(board.index / columns) === row).map((board) => board.height)));
  const columnX = columnWidths.map((_, column) => columnWidths.slice(0, column).reduce((sum, width) => sum + width + ARTBOARD_GAP_PX, 0));
  const rowY = rowHeights.map((_, row) => rowHeights.slice(0, row).reduce((sum, height) => sum + height + ARTBOARD_GAP_PX + LABEL_SPACE_PX, 0));
  const boards = sized.map((board) => ({ ...board, x: columnX[board.index % columns] ?? 0, y: rowY[Math.floor(board.index / columns)] ?? 0 }));
  const totalWidth = columnWidths.reduce((sum, width) => sum + width, 0) + ARTBOARD_GAP_PX * Math.max(0, columns - 1) || pageWidth;
  const totalHeight = rowHeights.reduce((sum, height) => sum + height + LABEL_SPACE_PX, 0) + ARTBOARD_GAP_PX * Math.max(0, rowHeights.length - 1) || MIN_ARTBOARD_HEIGHT_PX;

  const fitTo = useCallback((left: number, top: number, width: number, height: number) => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const roomWidth = viewport.clientWidth - FIT_INSETS.left - FIT_INSETS.right - FIT_PADDING_PX * 2;
    const roomHeight = viewport.clientHeight - FIT_INSETS.top - FIT_INSETS.bottom - FIT_PADDING_PX * 2;
    const zoom = clampZoom(Math.min(roomWidth / width, roomHeight / height, 1));
    setCamera({
      zoom,
      x: FIT_INSETS.left + FIT_PADDING_PX + (roomWidth - width * zoom) / 2 - left * zoom,
      y: FIT_INSETS.top + FIT_PADDING_PX + Math.max(0, (roomHeight - height * zoom) / 2) - top * zoom,
    });
  }, []);
  const fitAll = () => fitTo(0, -LABEL_SPACE_PX, totalWidth, totalHeight);
  const selectedBoard = boards.find((board) => board.label === selectedLabel) ?? null;
  const barBoard = selectedBoard ?? boards[0] ?? null;
  const fitSelected = () => (selectedBoard ? fitTo(selectedBoard.x, selectedBoard.y - LABEL_SPACE_PX, selectedBoard.width, selectedBoard.height + LABEL_SPACE_PX) : fitAll());

  // Opens framed once the artboards are known and measured.
  useLayoutEffect(() => {
    if (hasFittedRef.current || !labels || Object.keys(sizes).length < labels.length) return;
    hasFittedRef.current = true;
    fitAll();
  });

  const zoomAround = (factor: number, pointX: number, pointY: number) =>
    setCamera((current) => {
      const zoom = clampZoom(current.zoom * factor);
      return { zoom, x: pointX - (pointX - current.x) * (zoom / current.zoom), y: pointY - (pointY - current.y) * (zoom / current.zoom) };
    });
  const zoomAtCenter = (factor: number) => {
    const viewport = viewportRef.current;
    if (viewport) zoomAround(factor, viewport.clientWidth / 2, viewport.clientHeight / 2);
  };

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = viewport.getBoundingClientRect();
      if (event.ctrlKey || event.metaKey) return zoomAround(Math.exp(-Math.max(-WHEEL_DELTA_MAX, Math.min(WHEEL_DELTA_MAX, event.deltaY)) * WHEEL_ZOOM_SPEED), event.clientX - rect.left, event.clientY - rect.top);
      setCamera((current) => ({ ...current, x: current.x - (event.shiftKey ? event.deltaY : event.deltaX), y: current.y - (event.shiftKey ? 0 : event.deltaY) }));
    };
    viewport.addEventListener("wheel", onWheel, { passive: false });
    return () => viewport.removeEventListener("wheel", onWheel);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTyping(event.target)) return;
      if (event.code === "Space") {
        event.preventDefault();
        setIsSpaceDown(true);
      } else if (event.shiftKey && event.code === "Digit1") fitAll();
      else if (event.shiftKey && event.code === "Digit2") fitSelected();
      else if (event.key === "0" && !event.shiftKey) zoomAtCenter(1 / camera.zoom);
      else if (event.key === "+" || event.key === "=") zoomAtCenter(ZOOM_STEP);
      else if (event.key === "-") zoomAtCenter(1 / ZOOM_STEP);
      else if (event.key.toLowerCase() === "h") setTool("hand");
      else if (event.key.toLowerCase() === "v") setTool("move");
    };
    const onKeyUp = (event: KeyboardEvent) => event.code === "Space" && setIsSpaceDown(false);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  });

  const isHand = tool === "hand" || isSpaceDown;
  // Dragging anywhere moves the canvas (left or middle button); a press that doesn't move is still a click.
  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 && event.button !== 1) return;
    if (event.target instanceof Element && event.target.closest(".artboard-tools")) return;
    if (event.button === 1) event.preventDefault();
    didDragRef.current = false;
    panRef.current = { startX: event.clientX, startY: event.clientY, cameraX: camera.x, cameraY: camera.y, hasMoved: false };
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const pan = panRef.current;
    if (!pan) return;
    if (!pan.hasMoved) {
      if (Math.hypot(event.clientX - pan.startX, event.clientY - pan.startY) < DRAG_THRESHOLD_PX) return;
      pan.hasMoved = true;
      didDragRef.current = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      setIsPanning(true);
    }
    setCamera((current) => ({ ...current, x: pan.cameraX + event.clientX - pan.startX, y: pan.cameraY + event.clientY - pan.startY }));
  };
  const endPan = () => {
    panRef.current = null;
    setIsPanning(false);
  };

  return (
    <div
      ref={viewportRef}
      className="artboards"
      data-hand={isHand || undefined}
      style={{ "--dot-gap": `${Math.max(6, DOT_GAP_PX * camera.zoom)}px`, "--dot-x": `${camera.x}px`, "--dot-y": `${camera.y}px` } as React.CSSProperties}
      data-panning={isPanning || undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endPan}
      onPointerCancel={endPan}
      onClick={(event) => event.target === event.currentTarget && !didDragRef.current && onSelect(null)}
    >
      {!labels && frameUrl ? <iframe className="artboard-probe" src={frameUrl} title="" tabIndex={-1} aria-hidden="true" style={{ width: pageWidth }} onLoad={onProbeLoad} /> : null}
      <div className="artboards-world" style={{ transform: `translate(${camera.x}px, ${camera.y}px) scale(${camera.zoom})` }}>
        {boards.map((board) => (
          <section
            key={`${board.index}-${board.label ?? "page"}`}
            className="artboard"
            data-selected={board.label === selectedLabel || undefined}
            style={{ left: board.x, top: board.y, width: board.width, height: board.height }}
            onClick={() => !didDragRef.current && onSelect(board.label)}
            onDoubleClick={() => !didDragRef.current && fitTo(board.x, board.y - LABEL_SPACE_PX, board.width, board.height + LABEL_SPACE_PX)}
          >
            <span className="artboard-label" style={{ fontSize: 13 / camera.zoom, top: -26 / camera.zoom, maxWidth: board.width }}>
              <span className="artboard-name">{board.label ?? "Mockup"}</span>
              {board.width * camera.zoom > LABEL_MIN_SCREEN_PX ? (
                <em style={{ fontSize: 12 / camera.zoom }}>
                  {board.width} × {board.height}
                </em>
              ) : null}
            </span>
            <div className="artboard-clip">
              <Artboard pageUrl={frameUrl ?? pageUrl} label={board.label} pageWidth={pageWidth} size={board.size} onSize={(size) => setSizes((current) => (JSON.stringify(current[board.index]) === JSON.stringify(size) ? current : { ...current, [board.index]: size }))} />
            </div>
          </section>
        ))}
      </div>
      {boardBar && barBoard ? (
        <div className="artboard-bar" style={{ left: camera.x + (barBoard.x + barBoard.width) * camera.zoom, top: camera.y + (barBoard.y - LABEL_SPACE_PX) * camera.zoom }} onPointerDown={(event) => event.stopPropagation()} onClick={(event) => event.stopPropagation()}>
          {boardBar}
        </div>
      ) : null}
      <div className="artboard-tools" onPointerDown={(event) => event.stopPropagation()}>
        <button type="button" aria-pressed={tool === "move" && !isSpaceDown} title="Mover y seleccionar (V)" onClick={() => setTool("move")}>
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
            <path d="M5 3.5 18.5 10l-6 1.5L10 17.5Z" />
          </svg>
        </button>
        <button type="button" aria-pressed={isHand} title="Mano (H, o mantén Espacio)" onClick={() => setTool("hand")}>
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
            <path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V12M11 11.5v-7a1.5 1.5 0 0 1 3 0V12M14 11.5V6a1.5 1.5 0 0 1 3 0v8a6 6 0 0 1-6 6h-.5a6 6 0 0 1-4.6-2.2L3.6 15a1.5 1.5 0 0 1 2.3-1.9L8 15" />
          </svg>
        </button>
        <span className="artboard-sep" aria-hidden="true" />
        <button type="button" title="Alejar (-)" aria-label="Alejar" onClick={() => zoomAtCenter(1 / ZOOM_STEP)}>
          −
        </button>
        <button type="button" className="artboard-zoom num" title="Volver al 100 % (0)" onClick={() => zoomAtCenter(1 / camera.zoom)}>
          {Math.round(camera.zoom * 100)} %
        </button>
        <button type="button" title="Acercar (+)" aria-label="Acercar" onClick={() => zoomAtCenter(ZOOM_STEP)}>
          +
        </button>
        <span className="artboard-sep" aria-hidden="true" />
        <button type="button" className="artboard-fit" title="Ajustar todo (Shift+1)" onClick={fitAll}>
          Ajustar
        </button>
      </div>
    </div>
  );
};
