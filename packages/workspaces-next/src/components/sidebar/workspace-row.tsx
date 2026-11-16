import { memo } from "react";
import type { Workspace } from "@/api/types";
import { ChevronDownIcon } from "@/components/icons/session-icons";
import { CrownIcon } from "@/components/icons/status-icons";
import { Mochi } from "@/components/mochi/mochi";
import { useFavicon } from "@/hooks/use-favicon";
import { mochiColorFor } from "@/utils/mochi-color-for";
import { mochiOutfitFor } from "@/utils/mochi-outfit-for";
import { useSidebarActionsStore } from "./sidebar-actions-store";
import { WorkspaceSubline } from "./workspace-subline";
import { ClaudeAsterisk } from "@/components/thread/session-tab-parts";
import type { WorkspaceLiveInfo, WorkspaceRunState } from "./workspace-status";

const RUN_STATE_TO_MOCHI: Record<string, string> = { working: "working", approval: "approval", finished: "finished", error: "error" };
const WORKSPACE_RING: Record<string, string> = { working: "is-working", approval: "is-wait", finished: "is-ok", error: "is-error" };

interface WorkspaceRowProps extends WorkspaceLiveInfo {
  workspace: Workspace;
  runState: WorkspaceRunState;
  now: number;
  isCurrent: boolean;
  showTip: boolean;
  unread: number;
  unreadAsDot: boolean;
  /** Agentation annotations waiting for this workspace. */
  annotations: number;
  sessionCount: number;
  sessionsToggle: { isCollapsed: boolean; onToggle: () => void } | null;
  isPopping: boolean;
  /** Five minutes without activity: dimmed. */
  isQuiet: boolean;
  onOpen: (workspaceId: string) => void;
  onTogglePin: (workspaceId: string) => void;
  onSettings: (workspaceId: string) => void;
}

export const WorkspaceRow = memo(({ workspace, runState, workingCount, isSubagentOnly, isOnlyQuestions, now, isCurrent, showTip, unread, unreadAsDot, annotations, sessionCount, sessionsToggle, isPopping, isQuiet, onOpen, onTogglePin, onSettings }: WorkspaceRowProps) => {
  const favicon = useFavicon(workspace.id);
  const ring = runState ? WORKSPACE_RING[runState] : undefined;
  const openWorkspaceMenu = useSidebarActionsStore((store) => store.openWorkspaceMenu);
  return (
    <button
      type="button"
      className={isQuiet ? "workspace-row is-quiet" : "workspace-row"}
      data-workspace={workspace.id}
      aria-current={isCurrent}
      data-tip={showTip ? workspace.name : undefined}
      onClick={() => onOpen(workspace.id)}
      onContextMenu={(event) => {
        event.preventDefault();
        openWorkspaceMenu({ workspaceId: workspace.id, x: event.clientX, y: event.clientY });
      }}
    >
      <span className={ring ? `workspace-avatar ${ring}` : "workspace-avatar"}>
        <Mochi sizePx={24} resolutionPx={56} state={(runState && RUN_STATE_TO_MOCHI[runState]) || "sleeping"} color={mochiColorFor(workspace)} emote={workspace.mochiEmote ?? ""} outfit={mochiOutfitFor(workspace)} />
        {workspace.icon === "crown" ? (
          <span className="workspace-badge is-crown" title="Workspace principal">
            <CrownIcon />
          </span>
        ) : (
          <span className="workspace-badge" style={{ background: `color-mix(in srgb, ${workspace.color} 22%, #262626)`, color: workspace.color }}>
            {workspace.icon !== "letter" && favicon ? (
              <>
                {workspace.name[0]?.toUpperCase() ?? "?"}
                <img className="workspace-favicon" src={favicon} alt="" />
              </>
            ) : (
              // Only its letter: Claude's asterisk, like on its tabs.
              <span className="workspace-claude">
                <ClaudeAsterisk />
              </span>
            )}
          </span>
        )}
      </span>
      <span className="workspace-text">
        <span className="workspace-name">{workspace.name}</span>
        <WorkspaceSubline workspace={workspace} runState={runState} workingCount={workingCount} isSubagentOnly={isSubagentOnly} isOnlyQuestions={isOnlyQuestions} now={now} />
      </span>
      {sessionsToggle ? (
        <span
          className="workspace-collapse"
          role="button"
          tabIndex={-1}
          aria-expanded={!sessionsToggle.isCollapsed}
          aria-label={`${sessionsToggle.isCollapsed ? "Mostrar" : "Ocultar"} sesiones`}
          title={`${sessionsToggle.isCollapsed ? "Mostrar" : "Ocultar"} sesiones`}
          onClick={(event) => {
            event.stopPropagation();
            sessionsToggle.onToggle();
          }}
        >
          <ChevronDownIcon />
        </span>
      ) : null}
      <span
        className={isPopping ? "workspace-pin is-popping" : "workspace-pin"}
        role="button"
        tabIndex={-1}
        aria-pressed={Boolean(workspace.pinned)}
        aria-label={`${workspace.pinned ? "Desfijar" : "Fijar"} ${workspace.name}`}
        title={workspace.pinned ? "Desfijar" : "Fijar arriba"}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          onTogglePin(workspace.id);
        }}
      >
        <svg viewBox="0 0 24 24" width="13" height="13">
          <path d="M12 17v5" />
          <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
        </svg>
      </span>
      <span
        className="workspace-gear"
        role="button"
        tabIndex={-1}
        aria-label={`Configurar ${workspace.name}`}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          onSettings(workspace.id);
        }}
      >
        <svg viewBox="0 0 24 24" width="14" height="14">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      </span>
      {annotations ? (
        <span className="annotation-count" title="Anotaciones de Agentation esperando">
          {annotations}
        </span>
      ) : null}
      {unread ? (
        <span className={unreadAsDot ? "workspace-unread is-dot" : "workspace-unread"} title={unread === 1 ? "1 sesión con respuesta nueva" : `${unread} sesiones con respuesta nueva`}>
          {unreadAsDot ? "" : unread}
        </span>
      ) : null}
      {sessionCount ? <span className="workspace-count">{sessionCount}</span> : null}
    </button>
  );
});
