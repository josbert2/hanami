import { useQueryClient } from "@tanstack/react-query";
import { memo, type MouseEvent } from "react";
import type { Permission, Run, Session } from "@/api/types";
import { BranchIcon, PencilIcon, PinIcon, SnoozeIcon, TrashIcon } from "@/components/icons/session-icons";
import { prefetchSession } from "@/components/thread/thread-queries";
import { useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { formatWhen } from "@/utils/format-when";
import { relativeTime } from "@/utils/relative-time";
import { runAttention } from "@/utils/run-attention";
import { useSidebarActionsStore } from "./sidebar-actions-store";
import { SessionRenameInput } from "./session-rename-input";
import type { SessionActions } from "./use-session-actions";
import { isSubagentRun } from "./workspace-status";

const ATTENTION_LABEL = { approval: "Esperando tu permiso", question: "Te pregunta" };

interface SessionRowProps {
  session: Session;
  index: number;
  run: Run | undefined;
  permissions: Record<string, Permission>;
  isCurrent: boolean;
  isPinned: boolean;
  isUnread: boolean;
  snoozedUntil: number | null;
  branch: string | undefined;
  now: number;
  isPopping: boolean;
  isRemoving: boolean;
  actions: SessionActions;
  onOpen: (sessionId: string) => void;
}

const actionHandler = (run: (event: MouseEvent<HTMLSpanElement>) => void) => (event: MouseEvent<HTMLSpanElement>) => {
  event.preventDefault();
  event.stopPropagation();
  run(event);
};

export const SessionRow = memo(({ session, index, run, permissions, isCurrent, isPinned, isUnread, snoozedUntil, branch, now, isPopping, isRemoving, actions, onOpen }: SessionRowProps) => {
  const attention = run ? runAttention(run, permissions) : null;
  const isSub = !attention && run !== undefined && isSubagentRun(run);
  const node = run ? (attention ? ` is-approval${attention === "question" ? " is-question" : ""}` : ` is-live${isSub ? " is-sub" : ""}`) : isUnread ? " is-new" : "";
  const queryClient = useQueryClient();
  const workspaceId = useCurrentWorkspaceId();
  // Hovering a row starts reading its transcript, so by the click it's usually already there.
  const prefetch = () => {
    if (!isCurrent && workspaceId) prefetchSession(queryClient, workspaceId, session.sessionId);
  };
  const isRenaming = useSidebarActionsStore((store) => store.renamingSessionId === session.sessionId);
  const time = snoozedUntil ? `hasta ${formatWhen(snoozedUntil)}` : run ? "ahora" : relativeTime(session.lastModified, now).replace(/^hace /, "");
  return (
    <button type="button" className={`session-row is-two-line is-node${isUnread ? " is-unread" : ""}${isRemoving ? " is-removing" : ""}`} style={{ "--i": index }} data-session={session.sessionId} aria-current={isCurrent} title={session.title} onPointerEnter={prefetch} onFocus={prefetch} onClick={() => onOpen(session.sessionId)}>
      <span className={`session-node${node}`} aria-hidden="true" />
      {isRenaming ? <SessionRenameInput className="session-title" title={session.title} onSave={(title) => actions.saveName(session.sessionId, title)} /> : <span className="session-title">{session.title}</span>}
      <span className="session-when">{time}</span>
      <span className="session-sub">
        {run ? (
          <span className={`session-activity${attention ? " is-approval" : ""}${attention === "question" ? " is-question" : ""}${isSub ? " is-sub" : ""}`}>{attention ? ATTENTION_LABEL[attention] : run.activity || "Trabajando"}</span>
        ) : (
          <>
            {branch ? (
              <>
                <BranchIcon />
                <span>{branch}</span>
              </>
            ) : null}
            {isUnread ? (
              <>
                {branch ? <i aria-hidden="true">·</i> : null}
                <span>respuesta nueva</span>
              </>
            ) : null}
          </>
        )}
      </span>
      <span className="session-extra">
        {isPinned ? (
          <span className="session-pinned" aria-label="Fijada">
            <PinIcon />
          </span>
        ) : null}
      </span>
      <span className="session-actions">
        <span className={isPopping ? "session-pin is-popping" : "session-pin"} role="button" tabIndex={-1} aria-pressed={isPinned} aria-label={`${isPinned ? "Desfijar" : "Fijar"} sesión`} title={isPinned ? "Desfijar" : "Fijar arriba"} onClick={actionHandler(() => actions.togglePin(session.sessionId))}>
          <PinIcon />
        </span>
        <span className="session-delete session-snooze" role="button" tabIndex={-1} aria-label={`${snoozedUntil ? "Despertar" : "Posponer"} sesión`} title={snoozedUntil ? `Pospuesta hasta ${formatWhen(snoozedUntil)} · clic para despertarla` : "Posponer"} onClick={actionHandler((event) => actions.snooze(session.sessionId, event.currentTarget))}>
          <SnoozeIcon />
        </span>
        <span className="session-delete session-rename" role="button" tabIndex={-1} aria-label="Renombrar sesión" onClick={actionHandler(() => actions.rename(session.sessionId))}>
          <PencilIcon />
        </span>
        <span className="session-delete" role="button" tabIndex={-1} aria-label="Borrar sesión" onClick={actionHandler(() => actions.remove(session.sessionId))}>
          <TrashIcon />
        </span>
      </span>
    </button>
  );
});
