import { useQueries, useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { workspacesQuery } from "@/api/queries";
import type { Run } from "@/api/types";
import { useOpenRunSession } from "@/components/notify/use-open-run-session";
import { useOpenWorkspace } from "@/components/sidebar/use-open-workspace";
import { useGoToView } from "@/hooks/use-go-to-view";
import { useRunsStore } from "@/live/runs-store";
import type { OfficeMapEngine } from "./map/office-map-engine";
import { OfficeMap } from "./map/office-map";
import { MAP_THEMES, OFFICE_LAYOUTS } from "./map/map-themes";
import {
  DEFAULT_STAGE_WIDTH_PX,
  LEGEND,
  OFFICE_MODES,
  OFFICE_TICK_MS,
  SNAPSHOT_ATTEMPTS,
  SNAPSHOT_RETRY_MS,
} from "./office-constants";
import { OfficeDecorPanel } from "./office-decor-panel";
import { OfficeFeed } from "./office-feed";
import { OfficeLayoutCard } from "./office-layout-card";
import { openPedidosQuery } from "./office-queries";
import { useOfficeStore } from "./office-store";
import type { DecorInfo, LayoutStep, OfficeWorkspace, WorkspaceStatus } from "./office-types";
import { SalasActors } from "./rooms/salas-actors";
import type { SalasActor } from "./rooms/salas-motion";
import { salasActors } from "./rooms/salas-motion";
import { drawSalasScene, loadSalasTheme, salasLayout } from "./rooms/salas-scene";
import { SALAS_THEMES } from "./rooms/salas-themes";
import { useOfficeStatuses } from "./use-office-statuses";
import { useOfficeTeamAgents } from "./use-office-team-agents";

const NO_WORKSPACES: OfficeWorkspace[] = [];
const isOfficeMode = (value: string): value is "mapa" | "salas" =>
  value === "mapa" || value === "salas";
const layoutLabel = (layoutId: string) =>
  OFFICE_LAYOUTS.find((option) => option.id === layoutId)?.label.replace(/ \(.*\)$/, "") ??
  "Híbrido";
const wait = (milliseconds: number) =>
  new Promise((resolve) => window.setTimeout(resolve, milliseconds));

// Oficina: the workspaces as rooms of a pixel-art office and their Claude sessions as Mochis (Salas) or Gather
// characters (Mapa) that work, wait for you and rest, driven by the live run state. Clicking one opens its session.
export const OfficeView = () => {
  const openRunSession = useOpenRunSession();
  const openWorkspace = useOpenWorkspace();
  const goToView = useGoToView();
  const workspaces = useQuery(workspacesQuery).data ?? NO_WORKSPACES;
  const runs = useRunsStore((state) => state.runs);
  const { mode, salasTheme, setMode, setSalasTheme, setDecor } = useOfficeStore(
    useShallow((state) => ({
      mode: state.mode,
      salasTheme: state.salasTheme,
      setMode: state.setMode,
      setSalasTheme: state.setSalasTheme,
      setDecor: state.setDecor,
    })),
  );
  const [now, setNow] = useState(() => Date.now());
  const [stageWidth, setStageWidth] = useState(DEFAULT_STAGE_WIDTH_PX);
  const [engine, setEngine] = useState<OfficeMapEngine | null>(null);
  const [mapVersion, setMapVersion] = useState(0);
  const [themeLoads, setThemeLoads] = useState(0);
  const [isLayoutOpen, setIsLayoutOpen] = useState(false);
  const [layoutStep, setLayoutStep] = useState<LayoutStep>("theme");
  const [shots, setShots] = useState<Record<string, HTMLCanvasElement> | null>(null);
  const [isDecorOpen, setIsDecorOpen] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const pedidoCounts = useQueries({
    queries: workspaces.map((workspace) => openPedidosQuery(workspace.id)),
    combine: (results) => results.map((result) => result.data ?? 0),
  });
  const pedidosCountOf = useMemo(() => {
    const counts = new Map(
      workspaces.map((workspace, index) => [workspace.id, pedidoCounts[index] ?? 0]),
    );
    return (workspaceId: string) => counts.get(workspaceId) ?? 0;
  }, [workspaces, pedidoCounts]);
  const statuses = useOfficeStatuses(workspaces, now);
  const teamAgents = useOfficeTeamAgents();
  const navigate = useNavigate();
  const openAgentSession = useCallback(
    (workspaceId: string, sessionId: string) => void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId, sessionId } }),
    [navigate],
  );

  // Once a second (while the tab is visible): walks, idle strolls and finished runs fading back to free.
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!document.hidden) setNow(Date.now());
    }, OFFICE_TICK_MS);
    return () => window.clearInterval(timer);
  }, []);
  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const observer = new ResizeObserver(() =>
      setStageWidth(stage.clientWidth || DEFAULT_STAGE_WIDTH_PX),
    );
    observer.observe(stage);
    setStageWidth(stage.clientWidth || DEFAULT_STAGE_WIDTH_PX);
    return () => observer.disconnect();
  }, []);
  // Once the theme's Gather furniture is in, Salas is drawn again with it.
  useEffect(() => {
    let isCurrent = true;
    void loadSalasTheme(salasTheme).then(() => isCurrent && setThemeLoads((count) => count + 1));
    return () => {
      isCurrent = false;
    };
  }, [salasTheme]);

  const plan = useMemo(() => salasLayout(workspaces, stageWidth), [workspaces, stageWidth]);
  const sceneKey = JSON.stringify([
    salasTheme,
    themeLoads,
    plan.width,
    plan.height,
    workspaces.map((workspace) => [
      workspace.id,
      workspace.color,
      statuses.get(workspace.id)?.status !== "idle",
      pedidosCountOf(workspace.id),
    ]),
  ]);
  const sceneInputs = useRef({ plan, statuses, pedidosCountOf });
  sceneInputs.current = { plan, statuses, pedidosCountOf };
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const inputs = sceneInputs.current;
    drawSalasScene(canvas, salasTheme, inputs.plan, inputs.statuses, inputs.pedidosCountOf);
  }, [sceneKey, salasTheme]);
  const actors = useMemo(() => salasActors(plan, statuses), [plan, statuses]);

  // A walk's class comes off right when it arrives, not at the next tick.
  useEffect(() => {
    const remaining = actors
      .filter((actor) => actor.isWalking)
      .map((actor) => actor.walk.arriveAt - Date.now());
    if (!remaining.length) return;
    const timer = window.setTimeout(() => setNow(Date.now()), Math.max(0, Math.min(...remaining)));
    return () => window.clearTimeout(timer);
  }, [actors]);

  const open = useCallback(
    (workspaceId: string, run: Run | null) => {
      void goToView("workspaces");
      if (run) return void openRunSession(run);
      void openWorkspace(workspaceId);
    },
    [goToView, openRunSession, openWorkspace],
  );
  const openSalasActor = useCallback(
    (actor: SalasActor) =>
      open(
        actor.workspace.id,
        Object.values(runs).find((candidate) => candidate.workspaceId === actor.workspace.id) ??
          null,
      ),
    [open, runs],
  );
  const openMapActor = useCallback(
    (workspaceId: string, info: WorkspaceStatus) => open(workspaceId, info.run),
    [open],
  );
  const onDecorChange = useCallback((info: DecorInfo) => setDecor(info), [setDecor]);

  // The chooser opens by itself the first time; its pictures need the map laid out, so they're retried shortly.
  const openOnboard = useCallback(
    async (step: LayoutStep) => {
      if (!engine) return;
      setLayoutStep(step);
      setIsLayoutOpen(true);
      for (let attempt = 0; attempt < SNAPSHOT_ATTEMPTS; attempt += 1) {
        const taken = await engine.snapshots(statuses);
        if (taken) return setShots(taken);
        await wait(SNAPSHOT_RETRY_MS);
      }
    },
    [engine, statuses],
  );
  const hasAutoOpened = useRef(false);
  useEffect(() => {
    if (!engine || hasAutoOpened.current) return;
    hasAutoOpened.current = true;
    if (!engine.hasChosenLayout()) void openOnboard("theme");
  }, [engine, openOnboard]);

  const toggleDecor = () => {
    const isOpen = !isDecorOpen;
    setIsDecorOpen(isOpen);
    engine?.setEditing(isOpen);
  };

  return (
    <section className="office-view" id="office-view" data-office-mode={mode}>
      <header className="office-header">
        <div>
          <h1>Oficina</h1>
          <p>Tus sesiones de Claude trabajando. Toca un Mochi para abrir su conversación.</p>
        </div>
        <div className="office-modes" role="radiogroup" aria-label="Cómo ver la oficina">
          {OFFICE_MODES.map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={id === mode}
              data-office-mode={id}
              onClick={() => id !== mode && isOfficeMode(id) && setMode(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="office-layout-button"
          title="Diseño de la oficina"
          onClick={() => (isLayoutOpen ? setIsLayoutOpen(false) : void openOnboard("theme"))}
        >
          <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
            <rect x="3" y="3" width="18" height="18" rx="2"></rect>
            <path d="M3 10h18M10 10v11"></path>
          </svg>
          Diseño:{" "}
          <span>
            {engine
              ? `${MAP_THEMES[engine.theme()]?.label ?? "Startup"} · ${layoutLabel(engine.layout())}`
              : "Híbrido"}
          </span>
        </button>
        <button
          type="button"
          className="office-layout-button office-decor-button"
          aria-pressed={isDecorOpen}
          title="Poner objetos de Gather en el mapa"
          onClick={toggleDecor}
        >
          <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
            <path d="M12 3l2.2 5.3L20 9l-4.4 3.8L17 18.5 12 15.6 7 18.5l1.4-5.7L4 9l5.8-.7z"></path>
          </svg>
          Decorar
        </button>
        <div className="office-themes" role="radiogroup" aria-label="Estilo de la oficina">
          {Object.entries(SALAS_THEMES).map(([id, theme]) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={id === salasTheme}
              data-office-theme={id}
              style={{ "--a": theme.colors.wallTop, "--b": theme.colors.plankA }}
              onClick={() => id !== salasTheme && setSalasTheme(id)}
            >
              {theme.label}
            </button>
          ))}
        </div>
        <div className="office-legend">
          {LEGEND.map(([color, label]) => (
            <span key={label}>
              <i style={{ background: color }}></i>
              {label}
            </span>
          ))}
        </div>
      </header>
      <div className="office-body">
        <div className="office-stage" ref={stageRef}>
          <div className="office-world">
            <canvas className="office-canvas" aria-hidden="true" ref={canvasRef}></canvas>
            <div
              className="office-actors"
              style={{ width: `${plan.width}px`, height: `${plan.height}px` }}
            >
              <SalasActors actors={actors} me={plan.me} onOpen={openSalasActor} />
            </div>
          </div>
          <OfficeMap
            isActive={mode === "mapa"}
            statuses={statuses}
            workspaces={workspaces}
            teamAgents={teamAgents}
            pedidosCountOf={pedidosCountOf}
            stageWidth={stageWidth}
            renderVersion={mapVersion}
            onEngine={setEngine}
            onOpen={openMapActor}
            onOpenSession={openAgentSession}
            onDecorChange={onDecorChange}
          />
          <OfficeLayoutCard
            engine={engine}
            isOpen={isLayoutOpen}
            step={layoutStep}
            shots={shots}
            onStep={setLayoutStep}
            onClose={() => setIsLayoutOpen(false)}
            onChange={() => setMapVersion((version) => version + 1)}
          />
          <OfficeDecorPanel
            engine={engine}
            isOpen={isDecorOpen}
            onClose={() => {
              setIsDecorOpen(false);
              engine?.setEditing(false);
            }}
          />
        </div>
        <OfficeFeed />
      </div>
    </section>
  );
};
