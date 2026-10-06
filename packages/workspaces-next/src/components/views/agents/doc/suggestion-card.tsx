import { memo } from "react";
import type { AgentSuggestion } from "../agents-types";
import { dateLabel } from "../utils/date-label";
import { shortId } from "../utils/short-id";
import { DocIcon } from "./doc-icon";
import { TrackChanges } from "./track-changes";
import { useSuggestionActions } from "./use-suggestion-actions";

interface SuggestionCardProps {
  suggestion: AgentSuggestion;
  index?: number;
  total?: number;
  agentName?: string;
}

const Evidence = ({ suggestion }: { suggestion: AgentSuggestion }) => {
  const sessions = suggestion.sessions?.length
    ? suggestion.sessions
    : (suggestion.sessionIds ?? []).map((id) => ({ id, project: undefined, at: undefined }));
  return (
    <div className="adoc-why">
      {suggestion.reason ? `${suggestion.reason} ` : ""}
      {suggestion.quote ? <q>{suggestion.quote}</q> : null}
      <div className="adoc-src">
        {sessions.map((session) => (
          <span key={session.id}>
            sesión {shortId(session.id)}
            {session.project ? ` · ${session.project}` : ""}
            {session.at ? ` · ${dateLabel(session.at)}` : ""}
          </span>
        ))}
      </div>
    </div>
  );
};

export const SuggestionCard = memo(
  ({ suggestion, index, total, agentName }: SuggestionCardProps) => {
    const { decide, busyId } = useSuggestionActions();
    const verb =
      suggestion.type === "memory"
        ? "sugiere recordar"
        : suggestion.before
          ? "sugiere cambiar este bloque"
          : "sugiere agregar un bloque";
    const isBusy = busyId === suggestion.id;
    return (
      <article
        className="adoc-suggest"
        data-suggestion={suggestion.id}
        aria-label={`Sugerencia ${index ?? ""}`}
      >
        <div className="adoc-suggest-head">
          <DocIcon name="magic" extra="sm is-accent" />
          <b>Mentor</b> {verb}
          {agentName ? ` · ${agentName}` : ""}
          {total ? (
            <span className="adoc-num">
              {index} de {total}
            </span>
          ) : null}
        </div>
        <div className="adoc-suggest-body">
          <div className="adoc-suggest-text">
            <TrackChanges before={suggestion.before} after={suggestion.after} />
          </div>
          <Evidence suggestion={suggestion} />
        </div>
        <div className="adoc-suggest-actions">
          <button
            type="button"
            className="gh-fix is-quiet"
            data-suggestion-reject={suggestion.id}
            disabled={isBusy}
            onClick={() => decide(suggestion.id, "reject")}
          >
            <DocIcon name="close" extra="sm" />
            Rechazar
          </button>
          <button
            type="button"
            className="gh-fix is-quiet"
            data-suggestion-accept={suggestion.id}
            disabled={isBusy}
            onClick={() => decide(suggestion.id, "accept")}
          >
            <DocIcon name="check" extra="sm" />
            Aceptar
          </button>
        </div>
      </article>
    );
  },
);
