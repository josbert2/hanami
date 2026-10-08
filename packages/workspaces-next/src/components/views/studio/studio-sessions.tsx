import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { sessionsQuery } from "@/api/queries";
import { notify } from "@/components/notify/notify";
import { escapeHtml } from "@/components/views/agents/utils/escape-html";
import { useRunsStore } from "@/live/runs-store";
import { relativeTime } from "@/utils/relative-time";
import { SessionIcon } from "./studio-icons";
import { switchStudioSession } from "./studio-queries";
import { useStudioStore } from "./studio-store";
import type { Studio } from "./studio-types";

const OpenIcon = () => (
  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
  </svg>
);

// The estudio's sessions: the one it inherited context from, and its own chat sessions (the active one, earlier
// ones to go back to, and a fresh one that starts with the next message). Any of them opens in the thread.
export const StudioSessions = ({ workspaceId, studio, onChanged }: { workspaceId: string; studio: Studio; onChanged: () => void }) => {
  const navigate = useNavigate();
  const sessions = useQuery(sessionsQuery(workspaceId)).data ?? [];
  const isWorking = useRunsStore((state) => Object.values(state.studioRuns).some((run) => run.workspaceId === workspaceId && run.sessionId === studio.sessionId && (run.state === "working" || run.state === "approval")));
  const [isBusy, setIsBusy] = useState(false);
  const parent = studio.parentSessionId ? sessions.find((session) => session.sessionId === studio.parentSessionId) : null;
  const lastActivity = (sessionId: string) => sessions.find((session) => session.sessionId === sessionId)?.lastModified;
  const own = [...studio.sessions].reverse();

  const openInThread = (sessionId: string) => void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId, sessionId } });
  const switchTo = async (sessionId: string | null) => {
    setIsBusy(true);
    try {
      await switchStudioSession(workspaceId, studio.id, sessionId);
      // The chat stops following the run that created the estudio: it shows the session picked (or nothing yet).
      useStudioStore.getState().rememberCreatingRun(studio.id, "");
      onChanged();
    } catch (error) {
      notify({ kind: "error", title: "No se pudo cambiar de sesión", body: error instanceof Error ? escapeHtml(error.message) : "" });
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <section className="sx-card" aria-label="Sesiones">
      <header className="sx-card-head">
        <span className="sx-card-title">Sesiones</span>
        <span className="sx-spacer" />
        <button type="button" className="sx-link" disabled={isBusy || isWorking || !studio.sessionId} onClick={() => void switchTo(null)} title="La próxima vez que envíes algo arranca una sesión nueva que conoce el estudio">
          Nueva sesión
        </button>
      </header>

      {studio.parentSessionId && (
        <div className="sx-session is-parent">
          <span className="sx-session-icon">
            <SessionIcon />
          </span>
          <span className="sx-session-text">
            <span className="sx-session-kicker">Heredó contexto de</span>
            <span className="sx-session-title">{parent?.title || studio.parentSessionId.slice(0, 8)}</span>
          </span>
          <button type="button" className="sx-session-open" title="Abrir en el hilo" aria-label="Abrir en el hilo" onClick={() => openInThread(studio.parentSessionId ?? "")}>
            <OpenIcon />
          </button>
        </div>
      )}

      {!studio.sessionId && (
        <div className="sx-session is-active is-pending">
          <span className="sx-session-dot" aria-hidden="true" />
          <span className="sx-session-text">
            <span className="sx-session-title">Sesión nueva</span>
            <span className="sx-session-kicker">Arranca con lo próximo que envíes</span>
          </span>
        </div>
      )}

      {own.map((session, index) => {
        const isActive = session.id === studio.sessionId;
        const activity = lastActivity(session.id) ?? session.startedAt;
        return (
          <div key={session.id} className={`sx-session${isActive ? " is-active" : ""}`}>
            <span className="sx-session-dot" aria-hidden="true" />
            <span className="sx-session-text">
              <span className="sx-session-title">
                Sesión {own.length - index}
                {isActive && <span className="sx-session-badge">{isWorking ? "trabajando" : "en el chat"}</span>}
              </span>
              <span className="sx-session-kicker">{relativeTime(activity)}</span>
            </span>
            {!isActive && (
              <button type="button" className="sx-link" disabled={isBusy || isWorking} onClick={() => void switchTo(session.id)}>
                Usar
              </button>
            )}
            <button type="button" className="sx-session-open" title="Abrir en el hilo" aria-label="Abrir en el hilo" onClick={() => openInThread(session.id)}>
              <OpenIcon />
            </button>
          </div>
        );
      })}

      {!own.length && studio.sessionId === null && !studio.parentSessionId && <p className="sx-hint">Todavía no tiene sesiones.</p>}
    </section>
  );
};
