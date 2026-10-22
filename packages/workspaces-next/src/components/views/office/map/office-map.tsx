import { useEffect, useRef } from "react";
import type { OfficeWorkspace, WorkspaceStatus } from "../office-types";
import {
  type OfficeMapCallbacks,
  type OfficeMapEngine,
  type OfficeTeamAgent,
  createOfficeMap,
} from "./office-map-engine";

interface OfficeMapProps extends OfficeMapCallbacks {
  isActive: boolean;
  statuses: Map<string, WorkspaceStatus>;
  workspaces: OfficeWorkspace[];
  teamAgents: OfficeTeamAgent[];
  pedidosCountOf: (workspaceId: string) => number;
  stageWidth: number;
  renderVersion: number;
  onEngine: (engine: OfficeMapEngine | null) => void;
}

// The Gather map's host: two canvases (scene and characters) and the labels layer, driven by the map engine. It runs
// its frame loop only while Mapa is the mode on screen.
export const OfficeMap = ({
  isActive,
  statuses,
  workspaces,
  teamAgents,
  pedidosCountOf,
  stageWidth,
  renderVersion,
  onEngine,
  onOpen,
  onOpenSession,
  onDecorChange,
}: OfficeMapProps) => {
  const worldRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLCanvasElement>(null);
  const actorsRef = useRef<HTMLCanvasElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<OfficeMapEngine | null>(null);
  const callbacksRef = useRef({ onOpen, onOpenSession, onDecorChange });
  callbacksRef.current = { onOpen, onOpenSession, onDecorChange };

  useEffect(() => {
    const [world, scene, actorsCanvas, labels] = [
      worldRef.current,
      sceneRef.current,
      actorsRef.current,
      labelsRef.current,
    ];
    if (!world || !scene || !actorsCanvas || !labels) return;
    const engine = createOfficeMap(
      { world, scene, actorsCanvas, labels },
      {
        onOpen: (workspaceId, info) => callbacksRef.current.onOpen(workspaceId, info),
        onOpenSession: (workspaceId, sessionId) => callbacksRef.current.onOpenSession(workspaceId, sessionId),
        onDecorChange: (info) => callbacksRef.current.onDecorChange(info),
      },
    );
    engineRef.current = engine;
    onEngine(engine);
    return () => {
      engine.destroy();
      engineRef.current = null;
      onEngine(null);
    };
  }, [onEngine]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (!isActive) return engine.stop();
    engine.render(statuses, workspaces, pedidosCountOf, stageWidth, teamAgents);
    engine.start();
  }, [isActive, statuses, workspaces, teamAgents, pedidosCountOf, stageWidth, renderVersion]);

  return (
    <div className="office-map">
      <div className="omap-world" ref={worldRef}>
        <canvas className="omap-scene" aria-hidden="true" ref={sceneRef}></canvas>
        <canvas className="omap-actors" aria-hidden="true" ref={actorsRef}></canvas>
        <div className="omap-labels" ref={labelsRef}></div>
      </div>
    </div>
  );
};
