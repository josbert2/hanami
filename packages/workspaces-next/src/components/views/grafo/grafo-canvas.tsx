import type Graph from "graphology";
import FA2Layout from "graphology-layout-forceatlas2/worker";
import { inferSettings } from "graphology-layout-forceatlas2";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import Sigma from "sigma";

// How long ForceAtlas2 runs before the layout freezes: longer for bigger graphs, never forever.
const LAYOUT_MS_MIN = 1500;
const LAYOUT_MS_PER_NODE = 3;
const LAYOUT_MS_MAX = 9000;
const DIM_NODE = "#2a2a30";
const EDGE_COLOR = "rgba(255, 255, 255, 0.045)";
const EDGE_LIT = "rgba(255, 255, 255, 0.5)";
const LABEL_COLOR = "#e7e7e4";
const FOCUS_ZOOM = 0.35;

export interface GrafoCanvasHandle {
  focusNode: (node: string) => void;
  focusGroup: (group: number | null) => void;
}

interface GrafoCanvasProps {
  graph: Graph;
  selected: string | null;
  group: number | null;
  onSelect: (node: string | null) => void;
}

// The graph on WebGL (sigma): thousands of nodes stay smooth. Hovering or selecting a node lights it and its
// neighbors and dims the rest; a focused group does the same for its members.
export const GrafoCanvas = forwardRef<GrafoCanvasHandle, GrafoCanvasProps>(({ graph, selected, group, onSelect }, ref) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const sigmaRef = useRef<Sigma | null>(null);
  const hoveredRef = useRef<string | null>(null);
  const stateRef = useRef({ selected, group });
  const [isSettling, setSettling] = useState(true);
  stateRef.current = { selected, group };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    // Lit: the hovered node (or else the selected one) and its neighbors.
    const litOf = () => {
      const center = hoveredRef.current ?? stateRef.current.selected;
      return center && graph.hasNode(center) ? new Set([center, ...graph.neighbors(center)]) : null;
    };
    let lit = litOf();
    const sigma = new Sigma(graph, container, {
      settings: {
        renderEdgeLabels: false,
        hideEdgesOnMove: graph.size > 3000,
        labelRenderedSizeThreshold: graph.order > 800 ? 9 : 5,
        labelDensity: 0.6,
        labelGridCellSize: 90,
        zIndex: true,
        stagePadding: 40,
        minCameraRatio: 0.02,
        maxCameraRatio: 4,
      } as never,
      nodeReducer: (node, data, attrs) => {
        const { group: focusedGroup, selected: selectedNode } = stateRef.current;
        const isLit = lit ? lit.has(node) : focusedGroup === null || attrs.group === focusedGroup;
        const isCenter = node === hoveredRef.current || node === selectedNode;
        return {
          ...data,
          color: isLit ? data.color : DIM_NODE,
          labelColor: LABEL_COLOR,
          labelFont: "Inter, system-ui, sans-serif",
          labelVisibility: isCenter || (lit && isLit && graph.order < 4000) ? "visible" : isLit ? "auto" : "hidden",
          zIndex: isCenter ? 3 : isLit ? 2 : 0,
          highlighted: isCenter,
          backdropColor: "#18181b",
          backdropBorderColor: "rgba(255, 255, 255, 0.14)",
          backdropShadowColor: "rgba(0, 0, 0, 0.6)",
        };
      },
      edgeReducer: (edge, data) => {
        const [source, target] = graph.extremities(edge);
        const { group: focusedGroup } = stateRef.current;
        if (lit) return { ...data, color: lit.has(source) && lit.has(target) && (source === (hoveredRef.current ?? stateRef.current.selected) || target === (hoveredRef.current ?? stateRef.current.selected)) ? EDGE_LIT : EDGE_COLOR, visibility: lit.has(source) && lit.has(target) ? "visible" : "hidden" };
        if (focusedGroup !== null) {
          const inside = graph.getNodeAttribute(source, "group") === focusedGroup && graph.getNodeAttribute(target, "group") === focusedGroup;
          return { ...data, color: inside ? "rgba(255, 255, 255, 0.16)" : EDGE_COLOR, visibility: inside ? "visible" : "hidden" };
        }
        return { ...data, color: EDGE_COLOR };
      },
    });
    sigmaRef.current = sigma;
    const relight = () => {
      lit = litOf();
      sigma.refresh({ skipIndexation: true });
    };
    sigma.on("enterNode", ({ node }) => {
      hoveredRef.current = node;
      container.style.cursor = "pointer";
      relight();
    });
    sigma.on("leaveNode", () => {
      hoveredRef.current = null;
      container.style.cursor = "";
      relight();
    });
    sigma.on("clickNode", ({ node }) => onSelectRef.current(node));
    sigma.on("clickStage", () => onSelectRef.current(null));
    relightRef.current = relight;

    const layout = new FA2Layout(graph, { settings: { ...inferSettings(graph), barnesHutOptimize: graph.order > 400, adjustSizes: false, gravity: 0.8, scalingRatio: 14 } });
    layout.start();
    setSettling(true);
    const timer = window.setTimeout(() => {
      layout.stop();
      setSettling(false);
    }, Math.min(LAYOUT_MS_MAX, Math.max(LAYOUT_MS_MIN, graph.order * LAYOUT_MS_PER_NODE)));
    return () => {
      window.clearTimeout(timer);
      layout.kill();
      sigma.kill();
      sigmaRef.current = null;
    };
  }, [graph]);

  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const relightRef = useRef<() => void>(() => {});
  useEffect(() => relightRef.current(), [selected, group]);

  useImperativeHandle(ref, () => ({
    focusNode: (node) => {
      const sigma = sigmaRef.current;
      const display = sigma?.getNodeDisplayData(node);
      if (sigma && display) void sigma.getCamera().animate({ x: display.x, y: display.y, ratio: FOCUS_ZOOM }, { duration: 500 });
    },
    focusGroup: (focused) => {
      const sigma = sigmaRef.current;
      if (!sigma) return;
      if (focused === null) return void sigma.getCamera().animate({ x: 0.5, y: 0.5, ratio: 1 }, { duration: 500 });
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      graph.forEachNode((node, attrs) => {
        if (attrs.group !== focused) return;
        const display = sigma.getNodeDisplayData(node);
        if (!display) return;
        minX = Math.min(minX, display.x);
        maxX = Math.max(maxX, display.x);
        minY = Math.min(minY, display.y);
        maxY = Math.max(maxY, display.y);
      });
      if (minX === Infinity) return;
      const ratio = Math.min(1, Math.max(0.08, Math.max(maxX - minX, maxY - minY) * 1.4));
      void sigma.getCamera().animate({ x: (minX + maxX) / 2, y: (minY + maxY) / 2, ratio }, { duration: 500 });
    },
  }));

  const camera = () => sigmaRef.current?.getCamera();
  return (
    <div className="grafo-canvas">
      <div ref={containerRef} className="grafo-stage" />
      {isSettling ? <span className="grafo-settling">Acomodando el grafo…</span> : null}
      <div className="grafo-zoom" role="group" aria-label="Zoom">
        <button type="button" aria-label="Acercar" data-tip="Acercar" onClick={() => void camera()?.zoomIn({ duration: 250 })}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        </button>
        <button type="button" aria-label="Alejar" data-tip="Alejar" onClick={() => void camera()?.zoomOut({ duration: 250 })}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" /></svg>
        </button>
        <button type="button" aria-label="Ver todo" data-tip="Ver todo" onClick={() => void camera()?.animate({ x: 0.5, y: 0.5, ratio: 1, angle: 0 }, { duration: 400 })}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg>
        </button>
      </div>
    </div>
  );
});
GrafoCanvas.displayName = "GrafoCanvas";
