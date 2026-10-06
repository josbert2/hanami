import { TREE_AVATAR_PX } from "../agents-constants";
import type { Agent, MentorReport } from "../agents-types";
import { AvatarCanvas } from "../avatar-canvas";
import { DocIcon } from "../doc/doc-icon";
import { plural } from "../utils/plural";

interface MentorReportListProps {
  report: MentorReport;
  agentById: (agentId: string) => Agent | undefined;
  onSelect: (agentId: string) => void;
}

export const AgentLinkRow = ({
  agentId,
  agent,
  detail,
  onSelect,
}: {
  agentId: string;
  agent: Agent | undefined;
  detail: string;
  onSelect: (agentId: string) => void;
}) => (
  <li>
    {agent ? <AvatarCanvas avatar={agent.avatar} sizePx={TREE_AVATAR_PX} /> : null}
    <button
      type="button"
      className="adoc-link"
      data-doc-select={agentId}
      onClick={() => onSelect(agentId)}
    >
      {agent?.name ?? agentId}
    </button>
    <span className="adoc-num">{detail}</span>
  </li>
);

export const MentorReportList = ({ report, agentById, onSelect }: MentorReportListProps) => {
  const entries = Object.entries(report.perAgent ?? {});
  const changed = entries.filter(([, stats]) => stats.suggestions || stats.comments);
  const quiet = entries.length - changed.length;
  return (
    <>
      <ul className="adoc-report">
        {changed.map(([agentId, stats]) => (
          <AgentLinkRow
            key={agentId}
            agentId={agentId}
            agent={agentById(agentId)}
            onSelect={onSelect}
            detail={[
              stats.suggestions && plural(stats.suggestions, "mejora", "mejoras"),
              stats.comments && `${stats.comments} en espera`,
            ]
              .filter(Boolean)
              .join(" · ")}
          />
        ))}
        {quiet ? (
          <li className="is-quiet">
            <span className="adoc-report-dot">
              <DocIcon name="check" extra="sm" />
            </span>
            {plural(quiet, "agente sin cambios", "agentes sin cambios")}
          </li>
        ) : null}
        <li className="is-quiet">
          <span className="adoc-report-dot">
            <DocIcon name="history" extra="sm" />
          </span>
          Leyó {plural(report.sessionsRead, "sesión", "sesiones")} ·{" "}
          {plural(report.calls, "llamada", "llamadas")}
          <span className="adoc-num">
            {plural(report.suggestions, "sugerencia", "sugerencias")}
            {report.applied ? ` · ${report.applied} aplicadas` : ""}
          </span>
        </li>
      </ul>
      {report.error ? (
        <p className="adoc-note is-danger">
          No terminó: {report.error}. La próxima vez vuelve a leer esas sesiones.
        </p>
      ) : null}
      {report.pendingFiles ? (
        <p className="adoc-note">
          Quedaron {report.pendingFiles} transcripciones para la próxima vez (límite de sesiones).
        </p>
      ) : null}
    </>
  );
};
