import type { AgentSuggestion } from "../agents-types";
import { plural } from "../utils/plural";
import { DocIcon } from "./doc-icon";
import { useSuggestionActions } from "./use-suggestion-actions";

export const DocSummary = ({
  agentId,
  pending,
}: {
  agentId: string;
  pending: AgentSuggestion[];
}) => {
  const { acceptAll, isAcceptingAll } = useSuggestionActions();
  if (!pending.length) return null;
  const sessions = new Set(pending.flatMap((suggestion) => suggestion.sessionIds ?? []));
  const instructions = pending.filter((suggestion) => suggestion.type === "instructions").length;
  const memory = pending.length - instructions;
  const parts = [
    instructions && `${instructions} en las instrucciones`,
    memory && `${memory} en la memoria`,
  ]
    .filter(Boolean)
    .join(", ");
  const reviewFirst = () =>
    document
      .querySelector(".adoc-page .adoc-suggest, .adoc-page .adoc-mem-row.is-pending")
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  return (
    <section className="adoc-summary" aria-label="Resumen del Mentor">
      <span className="adoc-mentor-av is-md">
        <DocIcon name="magic" />
      </span>
      <div className="adoc-summary-text">
        <b>
          {pending.length === 1 ? "1 mejora propuesta" : `${pending.length} mejoras propuestas`} a
          partir de {plural(sessions.size, "sesión", "sesiones")}
        </b>
        <small>El Mentor lo vio en tus sesiones · {parts}</small>
      </div>
      <button type="button" className="gh-fix is-quiet" data-doc-review="" onClick={reviewFirst}>
        Revisar una por una
      </button>
      <button
        type="button"
        className="gh-fix"
        data-suggestion-accept-all={agentId}
        disabled={isAcceptingAll}
        onClick={() => acceptAll(agentId)}
      >
        <DocIcon name="check" extra="sm" />
        {pending.length === 1 ? "Aceptar" : `Aceptar las ${pending.length}`}
      </button>
    </section>
  );
};
