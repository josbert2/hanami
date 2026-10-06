import { type PointerEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { DRAG_THRESHOLD_PX, GRID_SIZE_PX, INITIAL_VIEW, WHEEL_ZOOM_RATE, ZOOM_STEP } from "./knowledge-constants";
import { KnowledgeEdges } from "./knowledge-edges";
import { KnowledgeNode } from "./knowledge-node";
import { KnowledgeToolbar } from "./knowledge-toolbar";
import type { CanvasNode, CanvasSize, CanvasTool, CanvasView, KnowledgeData, MoveStep, Point } from "./knowledge-types";
import { fitView } from "./utils/fit-view";
import { layoutNodes } from "./utils/layout-nodes";
import { minimapLayout } from "./utils/minimap-layout";
import { readSavedPositions, savePositions } from "./utils/saved-positions";
import { zoomAt } from "./utils/zoom-at";

interface KnowledgeCanvasProps {
  data: KnowledgeData | null;
  tool: CanvasTool;
  locked: boolean | null;
  selectedNodeId: string | null;
  drawer: ReactNode;
  onTool: (tool: CanvasTool) => void;
  onToggleLock: () => void;
  onReset: () => void;
  onOpenNode: (nodeId: string) => void;
}

interface Gesture {
  type: "node" | "pan";
  nodeId: string | null;
  start: Point;
  origin: Point;
  didMove: boolean;
}

const EMPTY_SIZE: CanvasSize = { width: 0, height: 0 };
const ALWAYS_READ_GROUPS = ["instructions", "memory"];
const IGNORED_TARGETS = ".ktoolbar, .kminimap, .kdrawer, .knode-add";

const clientSizeOf = (element: HTMLElement | null): CanvasSize => (element ? { width: element.clientWidth, height: element.clientHeight } : EMPTY_SIZE);
const sizeOf = (element: HTMLElement | null): CanvasSize => {
  const rect = element?.getBoundingClientRect();
  return rect ? { width: rect.width, height: rect.height } : EMPTY_SIZE;
};

// "Contexto" drawn like React Flow: dotted grid, cards with handles, elbow edges, pan and zoom, a minimap, undo/redo
// for moves and a lock. Mounted again (keyed) on every load, like the legacy show(): fresh layout, history and fit.
export const KnowledgeCanvas = ({ data, tool, locked, selectedNodeId, drawer, onTool, onToggleLock, onReset, onOpenNode }: KnowledgeCanvasProps) => {
  const canvasRef = useRef<HTMLDivElement>(null);
  const minimapRef = useRef<HTMLDivElement>(null);
  const gestureRef = useRef<Gesture | null>(null);
  const [layout] = useState(() => (data ? layoutNodes(data, readSavedPositions(data.workspace.id)) : { nodes: [], edges: [] }));
  const [nodes, setNodes] = useState<CanvasNode[]>(layout.nodes);
  const nodesRef = useRef(nodes);
  const [view, setView] = useState<CanvasView>(INITIAL_VIEW);
  const [undoStack, setUndoStack] = useState<MoveStep[]>([]);
  const [redoStack, setRedoStack] = useState<MoveStep[]>([]);
  const [isPanning, setIsPanning] = useState(false);
  const [canvasSize, setCanvasSize] = useState(EMPTY_SIZE);
  const [minimapSize, setMinimapSize] = useState(EMPTY_SIZE);

  const updateNodes = (next: CanvasNode[]) => {
    nodesRef.current = next;
    setNodes(next);
  };
  const fit = () => {
    const fitted = fitView(nodesRef.current, sizeOf(canvasRef.current));
    if (fitted) setView(fitted);
  };

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const minimap = minimapRef.current;
    if (!canvas || !minimap) return;
    const measure = () => {
      setCanvasSize(sizeOf(canvas));
      setMinimapSize(clientSizeOf(minimap));
    };
    measure();
    fit();
    const observer = new ResizeObserver(measure);
    observer.observe(canvas);
    observer.observe(minimap);
    return () => observer.disconnect();
    // The first fit happens once per mount; later fits are the toolbar's.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (event: WheelEvent) => {
      if (event.target instanceof Element && event.target.closest(".kdrawer")) return;
      event.preventDefault();
      const rect = canvas.getBoundingClientRect();
      setView((current) => zoomAt(current, Math.exp(-event.deltaY * WHEEL_ZOOM_RATE), { x: event.clientX - rect.left, y: event.clientY - rect.top }));
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheel);
  }, []);

  const moveNode = (nodeId: string, position: Point) => updateNodes(nodesRef.current.map((node) => (node.id === nodeId ? { ...node, ...position } : node)));
  const persist = () => {
    if (data) savePositions(data.workspace.id, nodesRef.current);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!(event.target instanceof Element) || event.target.closest(IGNORED_TARGETS)) return;
    const nodeId = event.target.closest<HTMLElement>("[data-node]")?.dataset.node ?? null;
    const node = nodesRef.current.find((candidate) => candidate.id === nodeId);
    const start = { x: event.clientX, y: event.clientY };
    if (node && tool === "select" && !locked) gestureRef.current = { type: "node", nodeId: node.id, start, origin: { x: node.x, y: node.y }, didMove: false };
    else {
      gestureRef.current = { type: "pan", nodeId: node?.id ?? null, start, origin: { x: view.x, y: view.y }, didMove: false };
      setIsPanning(true);
    }
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const gesture = gestureRef.current;
    if (!gesture) return;
    const deltaX = event.clientX - gesture.start.x;
    const deltaY = event.clientY - gesture.start.y;
    if (Math.abs(deltaX) + Math.abs(deltaY) > DRAG_THRESHOLD_PX) gesture.didMove = true;
    if (gesture.type === "node" && gesture.nodeId) moveNode(gesture.nodeId, { x: gesture.origin.x + deltaX / view.zoom, y: gesture.origin.y + deltaY / view.zoom });
    else setView((current) => ({ ...current, x: gesture.origin.x + deltaX, y: gesture.origin.y + deltaY }));
  };

  const onPointerUp = () => {
    const gesture = gestureRef.current;
    if (!gesture) return;
    gestureRef.current = null;
    setIsPanning(false);
    const moved = gesture.type === "node" ? nodesRef.current.find((node) => node.id === gesture.nodeId) : undefined;
    if (moved && gesture.didMove) {
      setUndoStack((current) => [...current, { id: moved.id, from: gesture.origin, to: { x: moved.x, y: moved.y } }]);
      setRedoStack([]);
      persist();
    }
    if (!gesture.didMove && gesture.nodeId) onOpenNode(gesture.nodeId);
  };

  const replay = (step: MoveStep, position: "from" | "to") => {
    moveNode(step.id, step[position]);
    persist();
  };
  const undo = () => {
    const step = undoStack.at(-1);
    if (!step) return;
    setUndoStack(undoStack.slice(0, -1));
    setRedoStack([...redoStack, step]);
    replay(step, "from");
  };
  const redo = () => {
    const step = redoStack.at(-1);
    if (!step) return;
    setRedoStack(redoStack.slice(0, -1));
    setUndoStack([...undoStack, step]);
    replay(step, "to");
  };
  const zoomFromCenter = (direction: "in" | "out") => {
    const size = sizeOf(canvasRef.current);
    setView((current) => zoomAt(current, direction === "in" ? ZOOM_STEP : 1 / ZOOM_STEP, { x: size.width / 2, y: size.height / 2 }));
  };

  const minimap = minimapLayout(nodes, view, canvasSize, minimapSize);
  const onMinimapPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.stopPropagation();
    if (!minimap) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const worldX = (event.clientX - rect.left) / minimap.scale + minimap.originX;
    const worldY = (event.clientY - rect.top) / minimap.scale + minimap.originY;
    const size = sizeOf(canvasRef.current);
    setView((current) => ({ ...current, x: size.width / 2 - worldX * current.zoom, y: size.height / 2 - worldY * current.zoom }));
  };

  const alwaysTokens = data ? data.groups.filter((group) => ALWAYS_READ_GROUPS.includes(group.id)).reduce((sum, group) => sum + group.tokens, 0) : 0;

  return (
    <div
      className={`kcanvas${isPanning ? " is-panning" : ""}`}
      id="kcanvas"
      data-tool={tool}
      data-locked={locked === null ? undefined : String(locked)}
      ref={canvasRef}
      style={{ backgroundPosition: `${view.x}px ${view.y}px`, backgroundSize: `${GRID_SIZE_PX * view.zoom}px ${GRID_SIZE_PX * view.zoom}px` }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
    >
      <div className="kviewport" id="kviewport" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})` }}>
        <KnowledgeEdges nodes={nodes} edges={layout.edges} />
        <div className="knodes" id="knodes">
          {data
            ? nodes.map((node) => <KnowledgeNode key={node.id} node={node} workspace={data.workspace} alwaysTokens={alwaysTokens} isSelected={node.id === selectedNodeId} />)
            : null}
        </div>
      </div>
      <KnowledgeToolbar
        tool={tool}
        isLocked={Boolean(locked)}
        zoom={view.zoom}
        canUndo={undoStack.length > 0}
        canRedo={redoStack.length > 0}
        onTool={onTool}
        onZoom={zoomFromCenter}
        onFit={fit}
        onUndo={undo}
        onRedo={redo}
        onToggleLock={onToggleLock}
        onReset={onReset}
      />
      <div
        className="kminimap"
        id="kminimap"
        aria-hidden="true"
        ref={minimapRef}
        data-scale={minimap ? String(minimap.scale) : undefined}
        data-origin-x={minimap ? String(minimap.originX) : undefined}
        data-origin-y={minimap ? String(minimap.originY) : undefined}
        onPointerDown={onMinimapPointerDown}
      >
        {minimap ? (
          <>
            {minimap.cards.map((card) => (
              <i key={card.id} className={`kmini-node is-${card.type}`} style={{ left: `${card.left}px`, top: `${card.top}px`, width: `${card.width}px`, height: `${card.height}px` }}></i>
            ))}
            <span className="kmini-view" style={{ left: `${minimap.frame.left}px`, top: `${minimap.frame.top}px`, width: `${minimap.frame.width}px`, height: `${minimap.frame.height}px` }}></span>
          </>
        ) : null}
      </div>
      {drawer}
    </div>
  );
};
