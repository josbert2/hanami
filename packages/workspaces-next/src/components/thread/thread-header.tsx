import type { ReactNode } from "react";
import type { Permission, Run, Workspace } from "@/api/types";
import { useLensConnectionsStore } from "@/live/lens-connections-store";
import { GithubPill } from "./github-pill";
import { PedidosChip } from "./pedidos-chip";
import { SessionTabs } from "./session-tabs";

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

// The eye gets a green dot while the project's page has the Lens toolbar open.
const LensButton = ({ workspaceId, onOpenLens }: { workspaceId: string; onOpenLens?: () => void }) => {
  const connection = useLensConnectionsStore((state) => state.connections.find((candidate) => candidate.workspaceId === workspaceId));
  return (
    <button
      type="button"
      className={`header-icon${connection ? " is-connected" : ""}`}
      id="open-lens"
      aria-label="Abrir el proyecto con Lens"
      title={connection ? `Lens conectado en ${connection.origin.replace(/^https?:\/\//, "")}` : "Abrir el proyecto con Lens (la toolbar manda a este workspace)"}
      onClick={onOpenLens}
    >
      <svg viewBox="0 0 24 24" width="16" height="16">
        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    </button>
  );
};

export const ThreadHeader = ({ workspace, workspaces, sessionId, title, runs, permissions, hasViewRun, island, onOpenLens, onToggleDev, isDevOpen = false, onLearnSession, onNewSession }: ThreadHeaderProps) => (
  <header className="thread-header">
    <SessionTabs workspaces={workspaces} workspaceId={workspace.id} sessionId={sessionId} title={title} runs={runs} permissions={permissions} hasViewRun={hasViewRun} />
    <h1 id="thread-title" className="sr-only-title" data-tip={title}>
      {title}
    </h1>
    <PedidosChip workspaceId={workspace.id} />
    <span className="pill" id="thread-workspace">
      {workspace.name}
    </span>
    <span className="pill mono" id="thread-branch" hidden={!workspace.git}>
      {workspace.git ? `⎇ ${workspace.git.branch}` : null}
    </span>
    <GithubPill workspaceId={workspace.id} />
    <span className="spacer" />
    <LensButton workspaceId={workspace.id} onOpenLens={onOpenLens} />
    <button type="button" className="header-icon dev-toggle" id="toggle-dev" aria-pressed={isDevOpen} aria-label="Panel lateral" title="Panel lateral" onClick={onToggleDev}>
      <svg viewBox="0 0 24 24" width="16" height="16">
        <rect x="3" y="4" width="18" height="16" rx="3" />
        <path d="M15 4v16" />
      </svg>
    </button>
    <button type="button" className="header-icon" id="learn-session" aria-label="Guardar lo aprendido" title="Guardar lo aprendido en el CLAUDE.md" onClick={onLearnSession}>
      <svg viewBox="0 0 24 24" width="16" height="16">
        <path d="M9 18h6M10 21h4" />
        <path d="M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1.1 1 1.8V16h5v-.3c0-.7.4-1.4 1-1.8A6 6 0 0 0 12 3Z" />
      </svg>
    </button>
    <button type="button" className="header-icon" id="new-session" aria-label="Nueva sesión" title="Nueva sesión" onClick={onNewSession}>
      <svg viewBox="0 0 24 24" width="16" height="16">
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
      </svg>
    </button>
    {island ?? <IslandPlaceholder />}
  </header>
);
