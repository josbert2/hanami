import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { sessionsQuery, workspacesQuery } from "@/api/queries";
import { SessionSublist } from "@/components/sidebar/session-sublist";
import { useCurrentSessionId, useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { useNow } from "@/hooks/use-now";
import "@/styles/sessions-column.css";
import { useOpenNewSession } from "./use-open-new-session";

// Paneles (Ajustes → Apariencia → Navegación): the open workspace's sessions in their own column, between the
// workspaces and the conversation, like Wasin's list of conversations: a search, then the list with its filters.
export const SessionsColumn = () => {
  const now = useNow();
  const navigate = useNavigate();
  const workspaceId = useCurrentWorkspaceId();
  const sessionId = useCurrentSessionId();
  const openNewSession = useOpenNewSession();
  const [query, setQuery] = useState("");
  const workspaces = useQuery(workspacesQuery);
  const workspace = workspaces.data?.find((candidate) => candidate.id === workspaceId);
  const sessions = useQuery({ ...sessionsQuery(workspaceId ?? ""), enabled: Boolean(workspaceId) });

  return (
    <section className="sessions-column" aria-label="Sesiones">
      <header className="sessions-column-head">
        <div className="sessions-column-title">
          <b>{workspace?.name ?? "Sesiones"}</b>
          <small>{sessions.data ? `${sessions.data.length} sesiones` : "…"}</small>
        </div>
        <button type="button" className="sessions-column-new" aria-label="Nueva sesión" title="Nueva sesión" onClick={openNewSession}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </button>
      </header>
      <label className="sessions-column-search">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input type="search" placeholder="Buscar en las sesiones" value={query} onChange={(event) => setQuery(event.target.value)} />
      </label>
      <div className="sessions-column-list">
        {workspace && sessions.data ? (
          <SessionSublist
            workspace={workspace}
            sessions={sessions.data}
            currentSessionId={sessionId}
            now={now}
            query={query}
            onOpen={(id) => void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId: workspace.id, sessionId: id } })}
          />
        ) : (
          <div className="sessions-column-skeleton" aria-hidden="true">
            {[0, 1, 2, 3].map((index) => (
              <i key={index} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
