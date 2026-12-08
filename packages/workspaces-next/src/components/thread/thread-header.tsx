import "@/styles/team.css";
import { TeamButton } from "./team/team-button";
import { type ReactNode, type RefObject, useEffect, useRef, useState } from "react";
import { SidebarToggleButton } from "./sidebar-toggle-button";
import type { Permission, Run, Workspace } from "@/api/types";
import { useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { EnvironmentButton } from "@/components/environment/environment-button";
import { PlanButton } from "./checklist/plan-panel";
import { ListsHistoryButton } from "./checklist/lists-history";
import { useLensConnectionsStore } from "@/live/lens-connections-store";
import { GithubPill } from "./github-pill";
import { PedidosChip } from "./pedidos-chip";
import { Px0Button } from "@/components/px0/px0-button";
import { SessionTabs } from "./session-tabs";
import { useQueryClient } from "@tanstack/react-query";
import { workspacesQuery } from "@/api/queries";
import { sendJson } from "@/components/sidebar/sidebar-api";
import { WindowControls } from "@/components/shell/window-controls";
import { RailSlot } from "@/components/shell/tool-rail-slot";

export interface ThreadHeaderActions {
  onOpenLens?: () => void;
  onToggleDev?: () => void;
  isDevOpen?: boolean;
  onLearnSession?: () => void;
  onNewSession?: () => void;
}

interface ThreadHeaderProps extends ThreadHeaderActions {
  workspace: Workspace;
  workspaces: Workspace[];
  sessionId: string | null;
  title: string;
  runs: Record<string, Run>;
  permissions: Record<string, Permission>;
  hasViewRun: boolean;
  island?: ReactNode;
}

const ISLAND_ROOM_GAP_PX = 16;

// The island is ported on its own (phase 2, "Isla y avisos"); until then its legacy markup stays here, hidden.
const IslandPlaceholder = () => (
  <div className="island" id="island" hidden>
    <div className="island-inner" id="island-inner">
      <canvas className="mochi" id="island-mochi" data-mochi="idle" width="96" height="96" style={{ width: 44, height: 44, margin: "-6px -2px -6px 0" }} />
      <div className="island-text">
        <span className="island-title" id="island-title" />
        <span className="island-activity" id="island-activity" />
      </div>
      <div className="island-dots" id="island-dots" />
    </div>
    <div className="island-panel" id="island-panel" />
  </div>
);

// The eye gets a green dot while the project's page has the Lens toolbar open. A Consulta has no project to open.
const LensButton = ({ workspaceId, onOpenLens, isScratch = false }: { workspaceId: string; onOpenLens?: () => void; isScratch?: boolean }) => {
  const connection = useLensConnectionsStore((state) => state.connections.find((candidate) => candidate.workspaceId === workspaceId));
  return (
    <button
      type="button"
      className={`header-icon${connection ? " is-connected" : ""}`}
      id="open-lens"
      aria-label="Abrir el proyecto con Lens"
      aria-disabled={isScratch || undefined}
      title={isScratch ? "Las consultas no tienen proyecto que abrir" : connection ? `Lens conectado en ${connection.origin.replace(/^https?:\/\//, "")}` : "Abrir el proyecto con Lens (la toolbar manda a este workspace)"}
      onClick={isScratch ? undefined : onOpenLens}
    >
      <svg viewBox="0 0 24 24" width="16" height="16">
        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    </button>
  );
};

const PanelIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16">
    <rect x="3" y="4" width="18" height="16" rx="3" />
    <path d="M15 4v16" />
  </svg>
);

const LearnIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16">
    <path d="M9 18h6M10 21h4" />
    <path d="M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1.1 1 1.8V16h5v-.3c0-.7.4-1.4 1-1.8A6 6 0 0 0 12 3Z" />
  </svg>
);

// The same switch as the Lens toolbar on the page («Resaltar re-renders»), kept per workspace: flip it here and that
// workspace's open pages follow on their next poll.
const LensScanSwitch = ({ workspace }: { workspace: Workspace }) => {
  const queryClient = useQueryClient();
  const isOn = workspace.lensScan !== "off";
  const toggle = async () => {
    const next = isOn ? "off" : "on";
    queryClient.setQueryData<Workspace[]>(workspacesQuery.queryKey, (list) => list?.map((item) => (item.id === workspace.id ? { ...item, lensScan: next } : item)));
    await sendJson(`/workspaces/${workspace.id}`, "PATCH", { lensScan: next }).catch(() => {});
    void queryClient.invalidateQueries({ queryKey: workspacesQuery.queryKey });
  };
  return (
    <button type="button" className="lens-scan-switch" role="switch" aria-checked={isOn} aria-label="Resaltar re-renders en las páginas de este workspace" title={isOn ? "Lens resalta los re-renders en las páginas de este workspace" : "Lens no resalta re-renders en este workspace"} onClick={() => void toggle()}>
      <i />
    </button>
  );
};

const MoreIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16">
    <circle cx="5" cy="12" r="1.2" />
    <circle cx="12" cy="12" r="1.2" />
    <circle cx="19" cy="12" r="1.2" />
  </svg>
);

// Variante 4: what's used now and then (px0 and «Guardar lo aprendido») goes into «⋯». px0's own button stays in the
// DOM, hidden, so its full-screen panel opens exactly as before.
const MoreActions = ({ workspace, canLearn, onLearnSession }: { workspace: Workspace; canLearn: boolean; onLearnSession?: () => void }) => {
  const [isOpen, setIsOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!isOpen) return;
    const onPointer = (event: PointerEvent) => event.target instanceof Node && !boxRef.current?.contains(event.target) && setIsOpen(false);
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setIsOpen(false);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [isOpen]);
  const openPx0 = () => {
    setIsOpen(false);
    boxRef.current?.querySelector<HTMLButtonElement>(".tabbar-more-px0 button")?.click();
  };
  return (
    <div className="tabbar-more-actions" ref={boxRef}>
      <button type="button" className="header-icon" aria-haspopup="menu" aria-expanded={isOpen} aria-label="Más acciones" title="Más acciones" onClick={() => setIsOpen((open) => !open)}>
        <MoreIcon />
      </button>
      <span className="tabbar-more-px0" hidden>
        <Px0Button workspace={workspace} />
      </span>
      {isOpen ? (
        <div className="tabbar-more-menu" role="menu">
          <button type="button" role="menuitem" disabled={Boolean(workspace.scratch)} title={workspace.scratch ? "Las consultas no tienen carpeta" : undefined} onClick={openPx0}>
            <span className="tabbar-more-ic">
              <span className="tabbar-more-mono">px0</span>
            </span>
            <span>Abrir px0</span>
          </button>
          <button
            type="button"
            role="menuitem"
            disabled={!canLearn}
            title={canLearn ? "Guardar lo aprendido en el CLAUDE.md" : "Primero tiene que haber una conversación"}
            onClick={() => {
              setIsOpen(false);
              onLearnSession?.();
            }}
          >
            <span className="tabbar-more-ic">
              <LearnIcon />
            </span>
            <span>Guardar lo aprendido</span>
          </button>
        </div>
      ) : null}
    </div>
  );
};

// With Mochi in the header the island sits in the middle of the bar: the tabs stop half its width (plus a gap) before
// the middle. In the corner (or hidden) the tabs can run up to the actions.
const useIslandRoom = (headerRef: RefObject<HTMLElement | null>) => {
  const islandPlace = useAppearanceStore((state) => state.values.islandPlace);
  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const island = header.querySelector<HTMLElement>(":scope > .island");
    const update = () => {
      if (island?.offsetWidth) header.style.setProperty("--tabbar-max", `calc(50% - ${island.offsetWidth / 2 + ISLAND_ROOM_GAP_PX}px)`);
      else header.style.removeProperty("--tabbar-max");
    };
    update();
    if (!island) return;
    const observer = new ResizeObserver(update);
    observer.observe(island);
    return () => observer.disconnect();
  }, [headerRef, islandPlace]);
};

// Ajustes → Pestañas de sesiones: the tab strip over the thread, the board's pedidos and the workspace's actions on the
// right. The "+" of the strip replaces the pencil; Mochi stays where Ajustes → Mochi puts it.
const TabbedHeader = ({ workspace, workspaces, sessionId, title, runs, permissions, hasViewRun, island, onOpenLens, onToggleDev, isDevOpen = false, onLearnSession, onNewSession }: ThreadHeaderProps) => {
  const headerRef = useRef<HTMLElement>(null);
  useIslandRoom(headerRef);
  const canLearn = Boolean(sessionId);
  return (
    <header className="thread-header has-tabbar" ref={headerRef}>
      <SidebarToggleButton />
      <SessionTabs workspaces={workspaces} workspaceId={workspace.id} sessionId={sessionId} title={title} runs={runs} permissions={permissions} hasViewRun={hasViewRun} onNewSession={onNewSession} />
      <h1 id="thread-title" className="sr-only-title">
        {title}
      </h1>
      <div className="tabbar-actions">
        <PedidosChip workspaceId={workspace.id} />
        <PlanButton />
        <ListsHistoryButton workspaceId={workspace.id} />
        <span className="tabbar-sep" aria-hidden="true" />
        {workspace.scratch ? null : <LensScanSwitch workspace={workspace} />}
        {/* The project's pieces live in the right bar (mockup cabecera-rail A): agents on top, Entorno with the code
            tools, Lens' eye with the ones that run things. */}
        <RailSlot slot="agents">
          <TeamButton workspaceId={workspace.id} workspaceName={workspace.name} sessionId={sessionId} />
        </RailSlot>
        <RailSlot slot="code">
          <EnvironmentButton workspace={workspace} runs={runs} />
        </RailSlot>
        <RailSlot slot="run">
          <LensButton workspaceId={workspace.id} onOpenLens={onOpenLens} isScratch={workspace.scratch} />
        </RailSlot>
        <MoreActions workspace={workspace} canLearn={canLearn} onLearnSession={onLearnSession} />
        <button type="button" className="header-icon dev-toggle" id="toggle-dev" aria-pressed={isDevOpen} aria-label="Panel lateral" title="Panel lateral" onClick={onToggleDev}>
          <PanelIcon />
        </button>
        <WindowControls placement="header" />
      </div>
      {island ?? <IslandPlaceholder />}
    </header>
  );
};

export const ThreadHeader = (props: ThreadHeaderProps) => {
  const isTabbed = useAppearanceStore((state) => state.values.sessionTabs === "on");
  if (isTabbed) return <TabbedHeader {...props} />;
  const { workspace, title, runs, island, onOpenLens, onToggleDev, isDevOpen = false, onLearnSession, onNewSession } = props;
  return (
    <header className="thread-header">
      <SidebarToggleButton />
      <h1 id="thread-title" className="sr-only-title" data-tip={title}>
        {title}
      </h1>
      <PedidosChip workspaceId={workspace.id} />
      <span className="pill" id="thread-workspace">
        {workspace.name}
      </span>
      {/* The branch now lives in the Entorno pill on the right; the legacy element stays (hidden) for its selectors. */}
      <span className="pill mono" id="thread-branch" hidden />
      <GithubPill workspaceId={workspace.id} />
      <span className="spacer" />
      <TeamButton workspaceId={workspace.id} workspaceName={workspace.name} sessionId={props.sessionId} />
      <PlanButton />
      <ListsHistoryButton workspaceId={workspace.id} />
      <EnvironmentButton workspace={workspace} runs={runs} />
      <Px0Button workspace={workspace} />
      <LensButton workspaceId={workspace.id} onOpenLens={onOpenLens} />
      <button type="button" className="header-icon dev-toggle" id="toggle-dev" aria-pressed={isDevOpen} aria-label="Panel lateral" title="Panel lateral" onClick={onToggleDev}>
        <PanelIcon />
      </button>
      <button type="button" className="header-icon" id="learn-session" aria-label="Guardar lo aprendido" title="Guardar lo aprendido en el CLAUDE.md" onClick={onLearnSession}>
        <LearnIcon />
      </button>
      <button type="button" className="header-icon" id="new-session" aria-label="Nueva sesión" title="Nueva sesión" onClick={onNewSession}>
        <svg viewBox="0 0 24 24" width="16" height="16">
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
        </svg>
      </button>
      <WindowControls placement="header" />
      {island ?? <IslandPlaceholder />}
    </header>
  );
};
