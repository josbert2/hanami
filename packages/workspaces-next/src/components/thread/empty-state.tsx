import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { apiRequest } from "@/api/client";
import { workspacesQuery } from "@/api/queries";
import type { Workspace } from "@/api/types";
import { PlainMochi } from "./plain-mochi";
import { EMPTY_MOCHI_RESOLUTION_PX, EMPTY_SUGGESTION_DELAY_MS, EMPTY_SUGGESTIONS_SHOWN } from "./thread-constants";
import { FolderIcon } from "./thread-icons";
import { suggestionsQuery } from "./thread-queries";
import type { EmptySuggestion } from "./thread-types";
import { formatAgo } from "./utils/format-ago";

interface EmptyStateProps {
  isHidden: boolean;
  onNewWorkspace?: () => void;
}

const RESTING_MOOD = { state: "sleeping", mood: "esperando un proyecto" };

// The empty screen has the shape of a session: Mochi asleep as the first message, offering the projects you already
// use with Claude as one-click workspaces.
export const EmptyState = ({ isHidden, onNewWorkspace }: EmptyStateProps) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const suggestions = useQuery({ ...suggestionsQuery, enabled: !isHidden });
  const [mochi, setMochi] = useState(RESTING_MOOD);
  const createWorkspace = useMutation({
    mutationFn: (suggestion: EmptySuggestion) => apiRequest<Workspace>("/workspaces", { method: "POST", body: { path: suggestion.path, name: suggestion.name } }),
    onMutate: () => setMochi({ state: "working", mood: "armando el workspace…" }),
    onSuccess: async (workspace) => {
      await queryClient.invalidateQueries({ queryKey: workspacesQuery.queryKey });
      void queryClient.invalidateQueries({ queryKey: suggestionsQuery.queryKey });
      void navigate({ to: "/w/$workspaceId", params: { workspaceId: workspace.id } });
    },
    onError: (error) => setMochi({ state: "error", mood: error.message }),
  });
  return (
    <div className="empty" id="empty-state" hidden={isHidden}>
      <header className="thread-header empty-header">
        <h1>Nueva sesión</h1>
        <span className="pill empty-pill">
          <FolderIcon size={13} />
          Sin workspace
        </span>
      </header>
      <div className="empty-body">
        <div className="empty-column">
          <div className="empty-ghosts" aria-hidden="true">
            <i className="empty-ghost-mine" />
            <div className="empty-ghost-lines">
              <i style={{ width: "92%" }} />
              <i style={{ width: "76%" }} />
              <i style={{ width: "52%" }} />
            </div>
            <i className="empty-ghost-tool" />
          </div>
          <div className="empty-step">
            <div className="empty-mochi-stage">
              <span className="empty-glow" aria-hidden="true" />
              <PlainMochi className="empty-mochi" id="empty-mochi" state={mochi.state} resolutionPx={EMPTY_MOCHI_RESOLUTION_PX} />
            </div>
            <div className="empty-message">
              <span className="empty-who">
                <b>Mochi</b> · <span id="empty-mood">{mochi.mood}</span>
              </span>
              <h1>
                Elige un <em>workspace</em> para empezar
              </h1>
              <p>
                Cada uno es la carpeta de un proyecto y guarda sus sesiones de Claude: lo que hagas aquí lo retomas con <code>claude --resume</code>.
              </p>
              <div
                className="empty-projects"
                id="empty-projects"
                onPointerOver={(event) => {
                  if (!createWorkspace.isPending && event.target instanceof Element && event.target.closest(".empty-project")) setMochi({ state: "idle", mood: "¿ese?" });
                }}
                onPointerLeave={() => !createWorkspace.isPending && setMochi(RESTING_MOOD)}
              >
                {(suggestions.data ?? []).slice(0, EMPTY_SUGGESTIONS_SHOWN).map((suggestion, index) => (
                  <button
                    key={suggestion.path}
                    type="button"
                    className={`empty-project${index === 0 ? " is-first" : ""}`}
                    data-suggestion-path={suggestion.path}
                    data-suggestion-name={suggestion.name}
                    style={{ "--delay": `${index * EMPTY_SUGGESTION_DELAY_MS}ms` }}
                    disabled={createWorkspace.isPending && createWorkspace.variables?.path === suggestion.path}
                    onClick={() => createWorkspace.mutate(suggestion)}
                  >
                    <span className="empty-project-name">
                      <FolderIcon size={15} />
                      {suggestion.name}
                    </span>
                    <span className="empty-project-path mono">{suggestion.displayPath}</span>
                    <span className="empty-project-meta">
                      {suggestion.sessions} {suggestion.sessions === 1 ? "sesión" : "sesiones"} · {formatAgo(suggestion.lastActivity)}
                    </span>
                  </button>
                ))}
              </div>
              <button type="button" className="empty-other" id="empty-other" onClick={onNewWorkspace}>
                <svg viewBox="0 0 24 24" width="15" height="15">
                  <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
                  <path d="M12 11v5M9.5 13.5h5" />
                </svg>
                Elegir otra carpeta…
              </button>
            </div>
          </div>
        </div>
      </div>
      <div className="empty-composer">
        <div className="composer-box">
          <span className="empty-placeholder">Pídele algo a Claude cuando elijas el workspace…</span>
          <div className="empty-composer-foot">
            <span className="empty-chip-ws">
              <FolderIcon size={14} />
              Elige un workspace
            </span>
            <button type="button" className="empty-cta" id="empty-new" onClick={onNewWorkspace}>
              <svg viewBox="0 0 24 24" width="15" height="15">
                <path d="M12 5v14M5 12h14" />
              </svg>
              Nuevo workspace
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
