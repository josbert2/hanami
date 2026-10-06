import { notify } from "@/components/notify/notify";
import {
  MENTOR_MAX_SESSIONS_MAX,
  MENTOR_MAX_SESSIONS_MIN,
  MENTOR_TIMEOUT_MAX_SEC,
  MENTOR_TIMEOUT_MIN_SEC,
  MENTOR_TIMEOUT_STEP_SEC,
  MODE_LABELS,
  SCHEDULE_LABELS,
  WATCH_NAMES_SHOWN,
} from "../agents-constants";
import { useAgentsStore } from "../agents-store";
import { DocIcon } from "../doc/doc-icon";
import { useDocData } from "../doc/use-doc-data";
import { useSelectAgent } from "../doc/use-select-agent";
import { plural } from "../utils/plural";
import { shortId } from "../utils/short-id";
import { whenLabel } from "../utils/when-label";
import { MentorReportList } from "./mentor-report";
import { LimitInput } from "./limit-input";
import { useMentorActions } from "./use-mentor-actions";

export const MentorSettings = ({ isLime = false }: { isLime?: boolean }) => {
  const { agents, mentor, agentById } = useDocData();
  const isWatchEditing = useAgentsStore((state) => state.isWatchEditing);
  const dryRun = useAgentsStore((state) => state.dryRun);
  const selectAgent = useSelectAgent();
  const actions = useMentorActions();
  if (!mentor) return <p className="adoc-dim adoc-pad">Cargando el Mentor…</p>;
  const { config } = mentor;
  const watched = config.watch === "all" ? null : new Set(config.watch);
  const report = mentor.lastReport;
  const isBusy = Boolean(mentor.running);
  const scheduleNote = SCHEDULE_LABELS.find((option) => option.value === config.schedule)?.note;

  const toggleEnabled = async (isEnabled: boolean) => {
    await actions.configure({ enabled: isEnabled });
    notify({
      kind: "info",
      title: isEnabled ? "Mentor prendido" : "Mentor apagado",
      body: isEnabled
        ? "Cada análisis gasta tokens. Puedes apagarlo cuando quieras."
        : "No va a leer sesiones ni gastar tokens.",
    });
  };

  const watchSummary = () => {
    if (!watched)
      return (
        <div className="adoc-watch">
          <span className="adoc-pill">Todos · {agents.length}</span>
        </div>
      );
    const names = agents.filter((agent) => watched.has(agent.id)).map((agent) => agent.name);
    return (
      <>
        <div className="adoc-watch">
          {names.length ? (
            <>
              {names.slice(0, WATCH_NAMES_SHOWN).map((name, index) => (
                <span className="adoc-pill" key={index}>
                  {name}
                </span>
              ))}
              {names.length > WATCH_NAMES_SHOWN ? (
                <span className="adoc-pill">+{names.length - WATCH_NAMES_SHOWN}</span>
              ) : null}
            </>
          ) : (
            <span className="adoc-dim">Ninguno: no va a leer nada.</span>
          )}
        </div>
        <p className="adoc-note">
          {names.length} de {agents.length}.
        </p>
      </>
    );
  };

  const watchEditor = (
    <div className="adoc-watch-edit">
      <label className="adoc-check">
        <input
          type="checkbox"
          data-mentor-watch-all=""
          checked={!watched}
          onChange={(event) =>
            void actions.configure({
              watch: event.currentTarget.checked ? "all" : agents.map((agent) => agent.id),
            })
          }
        />
        Todos los agentes
      </label>
      {agents.map((agent) => (
        <label className="adoc-check" key={agent.id}>
          <input
            type="checkbox"
            data-mentor-watch={agent.id}
            checked={!watched || watched.has(agent.id)}
            disabled={!watched}
            onChange={(event) => {
              const isChecked = event.currentTarget.checked;
              void actions.configure({
                watch: agents
                  .map((candidate) => candidate.id)
                  .filter((id) => (id === agent.id ? isChecked : Boolean(watched?.has(id)))),
              });
            }}
          />
          {agent.name}
        </label>
      ))}
    </div>
  );

  return (
    <section className="adoc-panel" aria-labelledby="adoc-h-mentor">
      <div className="adoc-panel-head">
        <span className="adoc-mentor-av is-md">
          <DocIcon name="magic" />
        </span>
        <div className="adoc-grow">
          <b id="adoc-h-mentor">Mentor</b>
          <small>Revisa sesiones y propone mejoras</small>
        </div>
        <label className="adoc-switch" title={`${config.enabled ? "Apagar" : "Prender"} el Mentor`}>
          <input
            type="checkbox"
            role="switch"
            data-mentor-enabled=""
            checked={config.enabled}
            aria-label="Mentor prendido"
            onChange={(event) => void toggleEnabled(event.currentTarget.checked)}
          />
          <span />
        </label>
      </div>
      <p className="adoc-panel-note">
        {config.enabled
          ? `${isBusy ? "Analizando sesiones ahora." : "Prendido."} Cada análisis gasta tokens de tu cuenta.`
          : "Apagado: no lee sesiones ni gasta tokens. No corre ni de noche ni al terminar una sesión."}
      </p>
      <div className="adoc-panel-sec">
        <h3>Cuándo corre</h3>
        <div className="adoc-seg" role="radiogroup" aria-label="Cuándo corre">
          {SCHEDULE_LABELS.map((option) => (
            <label key={option.value}>
              <input
                type="radio"
                name="adoc-schedule"
                value={option.value}
                data-mentor-schedule=""
                checked={config.schedule === option.value}
                onChange={() => void actions.configure({ schedule: option.value })}
              />
              <span>{option.label}</span>
            </label>
          ))}
        </div>
        <p className="adoc-note">{scheduleNote}</p>
      </div>
      <div className="adoc-panel-sec">
        <h3>
          Agentes que vigila
          <button
            type="button"
            className="adoc-link is-dim"
            data-mentor-watch-toggle=""
            onClick={() => useAgentsStore.setState({ isWatchEditing: !isWatchEditing })}
          >
            {isWatchEditing ? "Listo" : "Editar"}
          </button>
        </h3>
        {isWatchEditing ? watchEditor : watchSummary()}
      </div>
      <div className="adoc-panel-sec">
        <h3>Cómo aplica los cambios</h3>
        {MODE_LABELS.map((option) => (
          <label className="adoc-radio" key={option.value}>
            <input
              type="radio"
              name="adoc-mode"
              value={option.value}
              data-mentor-mode=""
              checked={config.mode === option.value}
              onChange={() => void actions.configure({ mode: option.value })}
            />
            <span>
              <b>{option.label}</b>
              <small>{option.hint}</small>
            </span>
          </label>
        ))}
      </div>
      <div className="adoc-panel-sec">
        <h3>Al terminar una tarea</h3>
        <label className="adoc-radio">
          <span className="adoc-switch">
            <input
              type="checkbox"
              role="switch"
              data-mentor-offer=""
              checked={config.suggestOnFinish}
              aria-label="Sugerir entrenamiento al terminar"
              onChange={(event) =>
                void actions.configure({ suggestOnFinish: event.currentTarget.checked })
              }
            />
            <span />
          </span>
          <span>
            <b>Sugerir entrenamiento al terminar</b>
            <small>
              Si la tarea usó agentes, te pregunta si los mandas a entrenar con esa sesión. Funciona
              aunque el Mentor esté apagado: entrenas tú, a mano.
            </small>
          </span>
        </label>
      </div>
      <div className="adoc-panel-sec">
        <h3>Límites</h3>
        <div className="adoc-limits">
          <label>
            Hasta{" "}
            <LimitInput
              limit="maxSessions"
              min={MENTOR_MAX_SESSIONS_MIN}
              max={MENTOR_MAX_SESSIONS_MAX}
              value={config.maxSessions}
              onCommit={(value) => void actions.configure({ maxSessions: value })}
            />{" "}
            sesiones por análisis
          </label>
          <label>
            Se corta a los{" "}
            <LimitInput
              limit="timeoutSec"
              min={MENTOR_TIMEOUT_MIN_SEC}
              max={MENTOR_TIMEOUT_MAX_SEC}
              step={MENTOR_TIMEOUT_STEP_SEC}
              value={config.timeoutSec}
              onCommit={(value) => void actions.configure({ timeoutSec: value })}
            />{" "}
            s
          </label>
        </div>
      </div>
      <div className="adoc-panel-sec">
        <h3>Último informe{report ? ` · ${whenLabel(report.at)}` : ""}</h3>
        {report ? (
          <MentorReportList report={report} agentById={agentById} onSelect={selectAgent} />
        ) : (
          <p className="adoc-note">Todavía no corrió.</p>
        )}
      </div>
      <div className="adoc-panel-foot">
        <button
          type="button"
          className={isLime ? "gh-fix" : "gh-fix is-quiet"}
          data-mentor-run=""
          disabled={!config.enabled || isBusy}
          title={config.enabled ? "" : "Préndelo primero"}
          onClick={actions.run}
        >
          <DocIcon name="play" extra="sm" />
          {isBusy ? "Analizando…" : "Analizar ahora"}
        </button>
        <button
          type="button"
          className="gh-fix is-quiet"
          data-mentor-dry=""
          disabled={isBusy || actions.isDryRunning}
          title="Junta el material sin llamar a Claude"
          onClick={actions.dryRun}
        >
          {actions.isDryRunning ? "Juntando…" : "Probar sin Claude"}
        </button>
      </div>
      {dryRun ? (
        <div className="adoc-dry">
          <b>Prueba sin Claude</b>
          <p>
            Revisó {plural(dryRun.filesScanned, "transcripción", "transcripciones")}:{" "}
            {plural(dryRun.sessions.length, "sesión", "sesiones")} con{" "}
            {plural(dryRun.calls, "llamada", "llamadas")} a agentes vigilados. El prompt tendría{" "}
            {dryRun.promptChars.toLocaleString("es")} caracteres.
          </p>
          {dryRun.sessions.length ? (
            <ul>
              {dryRun.sessions.map((session) => (
                <li key={session.id}>
                  <code>{shortId(session.id)}</code> {session.project} ·{" "}
                  {session.calls
                    .map(
                      (call) =>
                        `${agentById(call.agentId)?.name ?? call.agentId} (${plural(call.followups, "respuesta tuya", "respuestas tuyas")})`,
                    )
                    .join(", ")}
                </li>
              ))}
            </ul>
          ) : null}
          <button
            type="button"
            className="adoc-link is-dim"
            data-mentor-dry-close=""
            onClick={() => useAgentsStore.setState({ dryRun: null })}
          >
            Cerrar
          </button>
        </div>
      ) : null}
    </section>
  );
};
