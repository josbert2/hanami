import { DocIcon } from "../doc/doc-icon";
import { useDocData } from "../doc/use-doc-data";
import { useSelectAgent } from "../doc/use-select-agent";
import { pendingOf } from "../utils/pending-of";
import { plural } from "../utils/plural";
import { AgentLinkRow } from "./mentor-report";
import { MentorSettings } from "./mentor-settings";

export const MentorPage = ({ firstShownId }: { firstShownId: string | undefined }) => {
  const { mentor, suggestions, agentById } = useDocData();
  const selectAgent = useSelectAgent(firstShownId);
  const pending = pendingOf(suggestions);
  const byAgent = new Map<string, number>();
  for (const suggestion of pending)
    byAgent.set(suggestion.agentId, (byAgent.get(suggestion.agentId) ?? 0) + 1);
  return (
    <>
      <div className="adoc-bar">
        <button
          type="button"
          className="adoc-crumb"
          data-doc-select=""
          onClick={() => selectAgent("")}
        >
          Agentes
        </button>
        <span className="adoc-sep">/</span>
        <span className="adoc-cur">Mentor</span>
      </div>
      <div className="adoc-inner">
        <span className="adoc-mentor-av is-lg">
          <DocIcon name="magic" />
        </span>
        <h1 className="adoc-title">Mentor</h1>
        <p className="adoc-sub">
          Agente global · lee cómo trabajan los demás agentes y lo que les corriges, y propone
          mejoras a sus instrucciones o a su memoria
        </p>
        <MentorSettings isLime />
        <section className="adoc-section" aria-labelledby="adoc-h-wait">
          <div className="adoc-section-head">
            <h2 id="adoc-h-wait">Esperan tu respuesta</h2>
            <span className="adoc-meta">
              {pending.length
                ? plural(pending.length, "sugerencia", "sugerencias")
                : "Nada por ahora"}
            </span>
          </div>
          {byAgent.size ? (
            <ul className="adoc-report">
              {[...byAgent].map(([agentId, count]) => (
                <AgentLinkRow
                  key={agentId}
                  agentId={agentId}
                  agent={agentById(agentId)}
                  detail={plural(count, "mejora", "mejoras")}
                  onSelect={selectAgent}
                />
              ))}
            </ul>
          ) : (
            <p className="adoc-dim adoc-pad">
              Cuando el Mentor vea la misma corrección en dos sesiones, la propone aquí y en la
              página del agente.
            </p>
          )}
        </section>
        <section className="adoc-section" aria-labelledby="adoc-h-rules">
          <div className="adoc-section-head">
            <h2 id="adoc-h-rules">Sus instrucciones</h2>
            <span className="adoc-meta">Lo que le pide a Claude en cada análisis</span>
          </div>
          <pre className="adoc-rules">{mentor?.rules ?? ""}</pre>
        </section>
      </div>
    </>
  );
};
