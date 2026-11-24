import { type CSSProperties, memo, useEffect, useRef, useState } from "react";
import type { Workspace } from "@/api/types";
import { ChevronDownIcon } from "@/components/icons/session-icons";
import { CrownIcon } from "@/components/icons/status-icons";
import { Mochi } from "@/components/mochi/mochi";
import { useFavicon } from "@/hooks/use-favicon";
import { mochiColorFor } from "@/utils/mochi-color-for";
import { mochiOutfitFor } from "@/utils/mochi-outfit-for";
import { useSidebarActionsStore } from "./sidebar-actions-store";
import { DONE_RING_MS, useDoneRing } from "./use-done-ring";
import { WorkspaceSubline } from "./workspace-subline";
import { WorkspaceTip } from "./workspace-tip";
import { TOOLTIP_HIDE_EVENTS, TOOLTIP_SHOW_DELAY_MS } from "@/components/tooltip/tooltip-constants";

const TIP_LEAVE_MS = 160;
import { ClaudeAsterisk, STATE_GLYPHS } from "@/components/thread/session-tab-parts";
import type { WorkspaceLiveInfo, WorkspaceRunState } from "./workspace-status";

const RUN_STATE_TO_MOCHI: Record<string, string> = { working: "working", approval: "approval", finished: "finished", error: "error" };
const WORKSPACE_RING: Record<string, string> = { working: "is-working", approval: "is-wait", finished: "is-ok", error: "is-error" };

interface WorkspaceRowProps extends WorkspaceLiveInfo {
  workspace: Workspace;
  runState: WorkspaceRunState;
  /** Subagents or agents still working in the background, with or without a run. */
  hasBackgroundAgents: boolean;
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

const EmulateGlyph = () => (
  <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m2.5 13.5 7-7" />
    <path d="M9.5 1.5v2M9.5 7.5v2M6.5 4.5h-2M14.5 4.5h-2M11.6 2.4l-1.2 1.2M8.6 5.4 7.4 6.6" />
  </svg>
);

export const WorkspaceRow = memo(({ workspace, runState, hasBackgroundAgents, workingCount, isSubagentOnly, isOnlyQuestions, now, isCurrent, showTip, unread, unreadAsDot, annotations, sessionCount, sessionsToggle, isPopping, isQuiet, onOpen, onTogglePin, onSettings }: WorkspaceRowProps) => {
  const favicon = useFavicon(workspace.id);
  // Agents doing the work (a run only delegating, or agents left in the background) spin in their own color; what
  // waits for you (permission, error) still wins.
  const isAgentsWork = runState === "working" ? isSubagentOnly : hasBackgroundAgents && runState !== "approval" && runState !== "error";
  const isQuestion = runState === "approval" && isOnlyQuestions;
  const ring = isAgentsWork ? "is-working is-agents" : isQuestion ? "is-wait is-question" : runState ? WORKSPACE_RING[runState] : undefined;
  // Permission, question and error get their own Iconsax glyph (shield, question bubble, alert) like the tabs, over a
  // border in their color.
  const waitGlyph = isAgentsWork ? undefined : runState === "approval" ? STATE_GLYPHS[isQuestion ? "question" : "approval"] : runState === "error" ? STATE_GLYPHS.error : undefined;
  // Agents still working in the background count as working: the green border waits until they're done too.
  const doneRing = useDoneRing(workspace.id, isAgentsWork ? "working" : runState);
  // A project with its own icon (favicon) shows only that icon in the wide sidebar; the Mochi stays for the rest.
  const hasProjectIcon = workspace.icon !== "crown" && workspace.icon !== "letter" && Boolean(favicon);
  const openWorkspaceMenu = useSidebarActionsStore((store) => store.openWorkspaceMenu);
  // The narrow bar shows only icons: hovering one opens a card to its right with what matters about it.
  const [tipAnchor, setTipAnchor] = useState<DOMRect | null>(null);
  const tipTimer = useRef(0);
  const rowRef = useRef<HTMLButtonElement>(null);
  const hideTip = () => {
    window.clearTimeout(tipTimer.current);
    setTipAnchor(null);
  };
  // Leaving the icon gives the pointer a moment to reach the card (it has buttons); inside the card it stays.
  const leaveTip = () => {
    window.clearTimeout(tipTimer.current);
    tipTimer.current = window.setTimeout(() => setTipAnchor(null), TIP_LEAVE_MS);
  };
  useEffect(() => {
    if (!tipAnchor) return;
    const onOutside = (event: Event) => {
      const target = event.target instanceof Node ? event.target : null;
      // Only the bar's own scroll moves the icon: the thread scrolling by itself while Claude writes used to close it.
      if (event.type === "scroll" && !(target && target.contains(rowRef.current))) return;
      if (!(target instanceof Element && target.closest(".ws-tip"))) hideTip();
    };
    for (const type of TOOLTIP_HIDE_EVENTS) document.addEventListener(type, onOutside, true);
    return () => {
      for (const type of TOOLTIP_HIDE_EVENTS) document.removeEventListener(type, onOutside, true);
    };
  }, [tipAnchor]);
  useEffect(() => () => window.clearTimeout(tipTimer.current), []);
  return (
    <>
    <button
      ref={rowRef}
      type="button"
      className={["workspace-row", isQuiet && "is-quiet", workspace.temporal && "is-temporal"].filter(Boolean).join(" ")}
      data-workspace={workspace.id}
      draggable={!workspace.temporal}
      aria-current={isCurrent}
      aria-label={showTip ? workspace.name : undefined}
      onMouseEnter={(event) => {
        if (!showTip) return;
        const row = event.currentTarget;
        window.clearTimeout(tipTimer.current);
        tipTimer.current = window.setTimeout(() => row.isConnected && setTipAnchor(row.getBoundingClientRect()), tipAnchor ? 0 : TOOLTIP_SHOW_DELAY_MS);
      }}
      onMouseLeave={leaveTip}
      onClick={() => onOpen(workspace.id)}
      onContextMenu={(event) => {
        event.preventDefault();
        openWorkspaceMenu({ workspaceId: workspace.id, x: event.clientX, y: event.clientY });
      }}
    >
      <span className={["workspace-avatar", ring, hasProjectIcon && "has-project-icon"].filter(Boolean).join(" ")}>
        <Mochi sizePx={24} resolutionPx={56} state={(runState && RUN_STATE_TO_MOCHI[runState]) || "sleeping"} color={mochiColorFor(workspace)} emote={workspace.mochiEmote ?? ""} outfit={mochiOutfitFor(workspace)} />
        {workspace.icon === "crown" ? (
          <span className="workspace-badge is-crown" title="Workspace principal">
            <CrownIcon />
          </span>
        ) : (
          <span className="workspace-badge" style={{ background: `color-mix(in srgb, ${workspace.color} 22%, #262626)`, color: workspace.color }}>
            {workspace.icon !== "letter" && favicon ? (
              // Only the favicon: a letter under it showed through logos with a transparent background.
              <img className="workspace-favicon" src={favicon} alt="" />
            ) : workspace.temporal ? (
              // Emular: a magic wand instead of Claude's asterisk, so it reads as the throwaway one.
              <span className="workspace-claude">
                <EmulateGlyph />
              </span>
            ) : (
              // Only its letter: Claude's asterisk, like on its tabs.
              <span className="workspace-claude">
                <ClaudeAsterisk />
              </span>
            )}
          </span>
        )}
        {doneRing ? (
          // Finished: a green border around the icon that closes over three minutes.
          <svg key={doneRing.at} className="workspace-done-ring" viewBox="0 0 34 34" aria-hidden="true" style={{ "--done-ms": `${DONE_RING_MS}ms`, "--done-delay": `${doneRing.delayMs}ms` } as CSSProperties}>
            <rect x=".75" y=".75" width="32.5" height="32.5" rx="11" pathLength={100} />
          </svg>
        ) : null}
        {waitGlyph ? (
          <span className="workspace-wait-glyph" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              {waitGlyph.map((path) => (
                <path key={path.slice(0, 24)} d={path} />
              ))}
            </svg>
          </span>
        ) : null}
      </span>
      <span className="workspace-text">
        <span className="workspace-name">{workspace.name}</span>
        <WorkspaceSubline workspace={workspace} runState={runState} workingCount={workingCount} isSubagentOnly={isSubagentOnly} isOnlyQuestions={isOnlyQuestions} now={now} sessionCount={sessionCount} />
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
    {showTip && tipAnchor ? (
      <WorkspaceTip
        anchor={tipAnchor}
        info={{ workspace, sessionCount, unread, annotations, now }}
        onHover={(isInside) => (isInside ? window.clearTimeout(tipTimer.current) : leaveTip())}
        onDone={hideTip}
      />
    ) : null}
    </>
  );
});
