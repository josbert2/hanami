import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { type MouseEvent as ReactMouseEvent, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useShallow } from "zustand/react/shallow";
import { sessionsQuery } from "@/api/queries";
import type { Run, Workspace } from "@/api/types";
import { STATE_GLYPHS } from "@/components/thread/session-tab-parts";
import { isThreadPermission } from "@/components/thread/thread-guards";
import { answerPermission } from "@/components/thread/thread-queries";
import type { ThreadPermission } from "@/components/thread/thread-types";
import { useRunsStore } from "@/live/runs-store";
import { relativeTime } from "@/utils/relative-time";
import { isSubagentRun } from "./workspace-status";

// Iconsax outline-rounded "hierarchy", for the git branch.
const BRANCH_PATHS = [
  "M5 16.75C4.59 16.75 4.25 16.41 4.25 16V9C4.25 8.59 4.59 8.25 5 8.25C5.41 8.25 5.75 8.59 5.75 9V16C5.75 16.41 5.41 16.75 5 16.75Z",
  "M5.25 9.25C3.04 9.25 1.25 7.46 1.25 5.25C1.25 3.04 3.04 1.25 5.25 1.25C7.46 1.25 9.25 3.04 9.25 5.25C9.25 7.46 7.46 9.25 5.25 9.25ZM5.25 2.75C3.87 2.75 2.75 3.87 2.75 5.25C2.75 6.63 3.87 7.75 5.25 7.75C6.63 7.75 7.75 6.63 7.75 5.25C7.75 3.87 6.63 2.75 5.25 2.75Z",
  "M5 22.75C2.93 22.75 1.25 21.07 1.25 19C1.25 16.93 2.93 15.25 5 15.25C7.07 15.25 8.75 16.93 8.75 19C8.75 21.07 7.07 22.75 5 22.75ZM5 16.75C3.76 16.75 2.75 17.76 2.75 19C2.75 20.24 3.76 21.25 5 21.25C6.24 21.25 7.25 20.24 7.25 19C7.25 17.76 6.24 16.75 5 16.75Z",
  "M19 22.75C16.93 22.75 15.25 21.07 15.25 19C15.25 16.93 16.93 15.25 19 15.25C21.07 15.25 22.75 16.93 22.75 19C22.75 21.07 21.07 22.75 19 22.75ZM19 16.75C17.76 16.75 16.75 17.76 16.75 19C16.75 20.24 17.76 21.25 19 21.25C20.24 21.25 21.25 20.24 21.25 19C21.25 17.76 20.24 16.75 19 16.75Z",
  "M18.1701 16.7905C17.8601 16.7905 17.5701 16.6005 17.4601 16.2905C16.7301 14.1905 14.7501 12.7805 12.5201 12.7805L9.07011 12.7905C6.86011 12.7905 4.95011 11.3105 4.40011 9.19048C4.30011 8.79048 4.54011 8.38048 4.94011 8.28048C5.34011 8.18048 5.75011 8.42049 5.85011 8.82049C6.23011 10.2805 7.54011 11.3005 9.05011 11.3005L12.4901 11.2905C15.3801 11.2905 17.9301 13.1005 18.8701 15.8105C19.0101 16.2005 18.8001 16.6305 18.4101 16.7605C18.3301 16.7705 18.2501 16.7905 18.1701 16.7905Z",
];
// Iconsax outline-rounded "arrow-right3", for opening the session.
const ARROW_PATH =
  "M14.4301 18.8191C14.2401 18.8191 14.0501 18.7491 13.9001 18.5991C13.6101 18.3091 13.6101 17.8291 13.9001 17.5391L19.4401 11.9991L13.9001 6.45914C13.6101 6.16914 13.6101 5.68914 13.9001 5.39914C14.1901 5.10914 14.6701 5.10914 14.9601 5.39914L21.0301 11.4691C21.3201 11.7591 21.3201 12.2391 21.0301 12.5291L14.9601 18.5991C14.8101 18.7491 14.6201 18.8191 14.4301 18.8191Z M20.33 12.75H3.5C3.09 12.75 2.75 12.41 2.75 12C2.75 11.59 3.09 11.25 3.5 11.25H20.33C20.74 11.25 21.08 11.59 21.08 12C21.08 12.41 20.74 12.75 20.33 12.75Z";

const Glyph = ({ paths }: { paths: string[] | undefined }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    {(paths ?? []).map((path) => (
      <path key={path.slice(0, 24)} d={path} />
    ))}
  </svg>
);

const shortPath = (path: string) => path.replace(/^\/home\/[^/]+/, "~");
const elapsed = (since: number | undefined, now: number) => {
  if (!since) return "";
  const seconds = Math.max(0, Math.round((now - since) / 1000));
  return seconds < 60 ? `${seconds} s` : `${Math.round(seconds / 60)} min`;
};
const QUESTION_TOOL = "AskUserQuestion";
const EDGE_PX = 8;

type Tone = "working" | "subagent" | "approval" | "question" | "error";
interface SessionLine {
  run: Run;
  tone: Tone;
  permission: ThreadPermission | null;
}

// Live runs first (what waits for you on top), then the ones that just failed.
const linesOf = (runs: Run[], failed: Run[], permissions: ThreadPermission[]): SessionLine[] => {
  const live = runs.map((run): SessionLine => {
    const pending = permissions.filter((permission) => permission.runId === run.runId);
    const permission = pending.find((candidate) => candidate.toolName !== QUESTION_TOOL) ?? pending[0] ?? null;
    if (permission) return { run, tone: permission.toolName === QUESTION_TOOL ? "question" : "approval", permission };
    return { run, tone: run.state === "approval" ? "approval" : isSubagentRun(run) ? "subagent" : "working", permission: null };
  });
  const waiting = live.filter((line) => line.tone === "approval" || line.tone === "question");
  return [...waiting, ...failed.map((run): SessionLine => ({ run, tone: "error", permission: null })), ...live.filter((line) => !waiting.includes(line))];
};

export interface WorkspaceTipInfo {
  workspace: Workspace;
  sessionCount: number;
  unread: number;
  annotations: number;
  now: number;
}

interface WorkspaceTipProps {
  anchor: DOMRect;
  info: WorkspaceTipInfo;
  onHover: (isInside: boolean) => void;
  onDone: () => void;
}

// The narrow bar's hover card, to the right of the icon (variante 2 of manual-20261118-1500-tarjeta-workspace): the
// workspace's live sessions with their state, and the one waiting for you opened with what it asks and its buttons.
export const WorkspaceTip = ({ anchor, info, onHover, onDone }: WorkspaceTipProps) => {
  const { workspace, sessionCount, unread, annotations, now } = info;
  const navigate = useNavigate();
  const live = useRunsStore(useShallow((store) => ({ runs: store.runs, finishedRuns: store.finishedRuns, permissions: store.permissions })));
  const runs = Object.values(live.runs).filter((run) => run.workspaceId === workspace.id);
  const failed = Object.values(live.finishedRuns).filter((run) => run.workspaceId === workspace.id && run.state === "error");
  const permissions = Object.values(live.permissions).filter(isThreadPermission);
  const sessions = useQuery({ ...sessionsQuery(workspace.id), staleTime: 30_000 });
  const lines = linesOf(runs, failed, permissions);
  const titleOf = (run: Run) => sessions.data?.find((session) => session.sessionId === run.sessionId)?.title || run.title || "Sesión nueva";
  const openSession = (run: Run) => {
    onDone();
    if (run.sessionId) void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId: workspace.id, sessionId: run.sessionId } });
    else void navigate({ to: "/w/$workspaceId", params: { workspaceId: workspace.id } });
  };
  const answer = (permissionId: string, body: { choice: string; answers?: Record<string, string> }) => {
    void answerPermission(permissionId, body);
    onDone();
  };
  const branch = workspace.git?.branch;
  // The home folder alone (loose workspaces) says nothing.
  const path = workspace.scratch ? "" : shortPath(workspace.displayPath ?? workspace.path);
  const meta = [
    sessionCount ? `${sessionCount} ${sessionCount === 1 ? "sesión" : "sesiones"}` : "Sin sesiones",
    unread ? `${unread} sin leer` : "",
    annotations ? `${annotations} ${annotations === 1 ? "anotación" : "anotaciones"}` : "",
  ].filter(Boolean);
  const opened = lines.find((line) => line.tone !== "working" && line.tone !== "subagent");

  const subOf = ({ run, tone, permission }: SessionLine) => {
    if (tone === "error") return `Se detuvo con un error${run.endedAt ? ` · ${relativeTime(run.endedAt, now)}` : ""}`;
    if (tone === "question") return permission?.input?.questions?.[0]?.question ?? "Te hace una pregunta";
    if (tone === "approval") return permission?.toolName === "Bash" ? "Quiere ejecutar un comando" : `Pide permiso: ${permission?.toolName ?? "una herramienta"}`;
    return [run.activity, elapsed(run.startedAt, Date.now())].filter(Boolean).join(" · ");
  };

  const detailOf = (line: SessionLine) => {
    const { run, tone, permission } = line;
    if (tone === "approval" && permission) {
      const command = permission.input?.command ?? permission.summary ?? permission.input?.description;
      return (
        <div className="ws-tip-inline">
          {command ? (
            <pre className="ws-tip-cmd">
              {permission.toolName === "Bash" ? <span>$ </span> : null}
              {String(command)}
            </pre>
          ) : null}
          <div className="ws-tip-actions">
            <button type="button" className="ws-tip-btn" onClick={() => answer(permission.id, { choice: "deny" })}>
              Rechazar
            </button>
            <button type="button" className="ws-tip-btn is-primary" onClick={() => answer(permission.id, { choice: "allow" })}>
              Permitir
            </button>
          </div>
        </div>
      );
    }
    const questions = permission?.input?.questions ?? [];
    const question = questions[0];
    if (tone === "question" && permission && question) {
      // One single-choice question answers from here; anything longer opens the session.
      const canAnswer = questions.length === 1 && !question.multiSelect;
      return (
        <div className="ws-tip-inline">
          {canAnswer ? (
            <div className="ws-tip-opts">
              {question.options.map((option) => (
                <button key={option.label} type="button" className="ws-tip-opt" onClick={() => answer(permission.id, { choice: "answer", answers: { [question.question]: option.label } })}>
                  {option.label}
                </button>
              ))}
            </div>
          ) : null}
          <div className="ws-tip-actions is-one">
            <button type="button" className="ws-tip-btn" onClick={() => openSession(run)}>
              {canAnswer ? "Abrir la sesión" : `Responder ${questions.length > 1 ? `${questions.length} preguntas` : ""}`}
              <Glyph paths={[ARROW_PATH]} />
            </button>
          </div>
        </div>
      );
    }
    if (tone === "error") {
      return (
        <div className="ws-tip-inline">
          <div className="ws-tip-actions is-one">
            <button type="button" className="ws-tip-btn" onClick={() => openSession(run)}>
              Ver la sesión
              <Glyph paths={[ARROW_PATH]} />
            </button>
          </div>
        </div>
      );
    }
    return null;
  };

  // Centered on the icon, but always inside the window (a long list near the top or bottom would spill out).
  const cardRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const half = card.offsetHeight / 2;
    const center = anchor.top + anchor.height / 2;
    card.style.top = `${Math.min(Math.max(center, half + EDGE_PX), window.innerHeight - half - EDGE_PX)}px`;
  });
  const stop = (event: ReactMouseEvent) => event.stopPropagation();
  return createPortal(
    <div ref={cardRef} className="ws-tip" role="dialog" aria-label={workspace.name} style={{ left: anchor.right + 10, top: anchor.top + anchor.height / 2 }} onMouseEnter={() => onHover(true)} onMouseLeave={() => onHover(false)} onPointerDown={stop} onClick={stop}>
      <div className="ws-tip-head">
        <span className="ws-tip-name">{workspace.name}</span>
      </div>
      {path && path !== "~" ? <span className="ws-tip-path">{path}</span> : null}
      {lines.length ? (
        <div className="ws-tip-list">
          {lines.map((line) => {
            const isOpen = line === opened;
            return (
              <div key={line.run.runId} className={isOpen ? "ws-tip-session is-open" : "ws-tip-session"}>
                <button type="button" className="ws-tip-row" onClick={() => openSession(line.run)}>
                  <span className={`ws-tip-state is-${line.tone}`}>
                    {line.tone === "working" || line.tone === "subagent" ? <i className="ws-tip-ring" /> : <Glyph paths={STATE_GLYPHS[line.tone === "question" ? "question" : line.tone === "error" ? "error" : "approval"]} />}
                  </span>
                  <span className="ws-tip-text">
                    <b>{titleOf(line.run)}</b>
                    <small>{subOf(line)}</small>
                  </span>
                </button>
                {isOpen ? detailOf(line) : null}
              </div>
            );
          })}
        </div>
      ) : null}
      <div className="ws-tip-meta">
        {branch ? (
          <span className="ws-tip-branch">
            <Glyph paths={BRANCH_PATHS} />
            {branch}
          </span>
        ) : null}
        {meta.map((item) => (
          <span key={item}>{item}</span>
        ))}
        {!lines.length && workspace.lastActivity ? <span>Activo {relativeTime(workspace.lastActivity, now)}</span> : null}
      </div>
    </div>,
    document.body,
  );
};
