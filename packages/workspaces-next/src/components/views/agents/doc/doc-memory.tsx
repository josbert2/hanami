import { useRef } from "react";
import { FACT_MAX_CHARS } from "../agents-constants";
import { useAgentsStore } from "../agents-store";
import type { Agent, MemoryFact } from "../agents-types";
import { dateLabel } from "../utils/date-label";
import { plural } from "../utils/plural";
import { shortId } from "../utils/short-id";
import { DocIcon } from "./doc-icon";
import { useDocData } from "./use-doc-data";
import { useMemoryActions } from "./use-memory-actions";

const GHOST_ROWS = [
  { widths: ["78%", "70%", "44px"], opacity: undefined },
  { widths: ["62%", "56%", "38px"], opacity: 0.6 },
  { widths: ["70%", "64%", "42px"], opacity: 0.3 },
];

const FactSource = ({ fact }: { fact: MemoryFact }) => {
  const sessions = fact.sessions ?? [];
  if (fact.source === "mentor")
    return (
      <>
        Mentor
        <code>
          {sessions.length > 1
            ? `de ${sessions.length} sesiones`
            : sessions.length
              ? `sesión ${shortId(sessions[0])}`
              : "de tus sesiones"}
        </code>
      </>
    );
  return <>Tú{sessions.length ? <code>sesión {shortId(sessions[0])}</code> : null}</>;
};

export const DocMemory = ({ agent }: { agent: Agent }) => {
  const { mentor } = useDocData();
  const editingFactId = useAgentsStore((state) => state.editingFactId);
  const isAddingFact = useAgentsStore((state) => state.isAddingFact);
  const actions = useMemoryActions(agent);
  const newRef = useRef<HTMLInputElement>(null);
  const editRef = useRef<HTMLInputElement>(null);
  const memory = agent.memory ?? [];
  const pendingCount = memory.filter((fact) => fact.status === "pending").length;
  const lastRunStats = mentor?.lastReport?.perAgent?.[agent.id];

  const addRow = isAddingFact ? (
    <li className="adoc-mem-row is-adding">
      <input
        className="adoc-input"
        data-fact-new=""
        placeholder="Un hecho que deba recordar, en una línea"
        maxLength={FACT_MAX_CHARS}
        aria-label="Nuevo hecho"
        ref={newRef}
        autoFocus
        onKeyDown={(event) => {
          if (event.key === "Enter") actions.saveNew(event.currentTarget);
          if (event.key === "Escape") actions.cancel(event.currentTarget);
        }}
      />
      <span className="adoc-mem-src">Tú</span>
      <span className="adoc-mem-date">{dateLabel(Date.now())}</span>
      <span className="adoc-mem-acts">
        <button
          type="button"
          className="adoc-icon"
          data-fact-save=""
          aria-label="Guardar hecho"
          onClick={() => actions.saveNew(newRef.current)}
        >
          <DocIcon name="check" />
        </button>
        <button
          type="button"
          className="adoc-icon"
          data-fact-cancel=""
          aria-label="Cancelar"
          onClick={() => actions.cancel(null)}
        >
          <DocIcon name="close" />
        </button>
      </span>
    </li>
  ) : null;

  const rowActions = (fact: MemoryFact) => {
    if (editingFactId === fact.id)
      return (
        <>
          <button
            type="button"
            className="adoc-icon"
            data-fact-save-edit={fact.id}
            aria-label="Guardar"
            onClick={() => actions.saveEdit(fact.id, editRef.current)}
          >
            <DocIcon name="check" />
          </button>
          <button
            type="button"
            className="adoc-icon"
            data-fact-cancel=""
            aria-label="Cancelar"
            onClick={() => actions.cancel(null)}
          >
            <DocIcon name="close" />
          </button>
        </>
      );
    const editButton = (
      <button
        type="button"
        className="adoc-icon"
        data-fact-editing={fact.id}
        aria-label="Editar hecho"
        title="Editar"
        onClick={() => actions.startEdit(fact.id)}
      >
        <DocIcon name="edit" />
      </button>
    );
    if (fact.status === "pending")
      return (
        <>
          <button
            type="button"
            className="adoc-icon is-accent"
            data-fact-approve={fact.id}
            aria-label="Aprobar hecho"
            title="Aprobar"
            onClick={() => actions.decide(fact, true)}
          >
            <DocIcon name="check" />
          </button>
          {editButton}
          <button
            type="button"
            className="adoc-icon is-danger"
            data-fact-reject={fact.id}
            aria-label="Rechazar hecho"
            title="Rechazar"
            onClick={() => actions.decide(fact, false)}
          >
            <DocIcon name="close" />
          </button>
        </>
      );
    return (
      <>
        {editButton}
        <button
          type="button"
          className="adoc-icon is-danger"
          data-fact-delete={fact.id}
          aria-label="Borrar hecho"
          title="Borrar"
          onClick={() => actions.remove(fact.id)}
        >
          <DocIcon name="trash" />
        </button>
      </>
    );
  };

  return (
    <section className="adoc-section" aria-labelledby="adoc-h-mem">
      <div className="adoc-section-head">
        <h2 id="adoc-h-mem">Memoria</h2>
        <span className="adoc-meta">
          Lo que aprendió de tus sesiones. Lo aprobado va en su prompt como «Lo que aprendiste:».
        </span>
        {pendingCount ? (
          <span className="adoc-right">
            <span className="adoc-pill is-warning">
              <i />
              {pendingCount} por aprobar
            </span>
          </span>
        ) : null}
      </div>
      <ul className="adoc-mem">
        <li className="adoc-mem-row is-head">
          <span>Hecho</span>
          <span>Fuente</span>
          <span>Fecha</span>
          <span />
        </li>
        {memory.map((fact, factIndex) => (
          <li
            className={fact.status === "pending" ? "adoc-mem-row is-pending" : "adoc-mem-row"}
            key={fact.id ?? factIndex}
          >
            <span className="adoc-mem-fact">
              {editingFactId === fact.id ? (
                <input
                  className="adoc-input"
                  data-fact-edit={fact.id}
                  defaultValue={fact.text}
                  maxLength={FACT_MAX_CHARS}
                  aria-label="Editar hecho"
                  ref={editRef}
                  autoFocus
                  onFocus={(event) =>
                    event.currentTarget.setSelectionRange(
                      event.currentTarget.value.length,
                      event.currentTarget.value.length,
                    )
                  }
                  onKeyDown={(event) => {
                    if (event.key === "Enter") actions.saveEdit(fact.id, event.currentTarget);
                    if (event.key === "Escape") actions.cancel(event.currentTarget);
                  }}
                />
              ) : fact.status === "pending" ? (
                <ins className="adoc-ins">{fact.text}</ins>
              ) : (
                fact.text
              )}
            </span>
            <span className="adoc-mem-src">
              <FactSource fact={fact} />
            </span>
            <span className="adoc-mem-date">{dateLabel(fact.at)}</span>
            <span className="adoc-mem-acts">{rowActions(fact)}</span>
          </li>
        ))}
        {addRow}
        {!memory.length && !isAddingFact ? (
          <>
            <li className="adoc-empty-lead">
              <b>Este agente todavía no aprendió nada</b>
              <p>
                Aquí aparecerán los hechos que le enseñes o que el Mentor saque de tus sesiones.
                {lastRunStats
                  ? ` En su último análisis revisó ${plural(lastRunStats.sessions, "sesión", "sesiones")} de este agente.`
                  : ""}
              </p>
              <button
                type="button"
                className="gh-fix is-quiet"
                data-fact-add=""
                onClick={actions.startAdd}
              >
                <DocIcon name="add" extra="sm" />
                Agregar el primer hecho
              </button>
            </li>
            {GHOST_ROWS.map((ghost, index) => (
              <li
                className="adoc-mem-row is-ghost"
                aria-hidden="true"
                style={ghost.opacity === undefined ? undefined : { opacity: ghost.opacity }}
                key={index}
              >
                <span className="adoc-ghost" style={{ width: ghost.widths[0] }} />
                <span className="adoc-ghost" style={{ width: ghost.widths[1] }} />
                <span className="adoc-ghost" style={{ width: ghost.widths[2] }} />
                <span />
              </li>
            ))}
          </>
        ) : null}
        {memory.length || isAddingFact ? (
          <li className="adoc-mem-foot">
            <button
              type="button"
              className="gh-fix is-quiet"
              data-fact-add=""
              onClick={actions.startAdd}
            >
              <DocIcon name="add" extra="sm" />
              Agregar un hecho
            </button>
            <span className="adoc-num">
              {plural(memory.length, "hecho", "hechos")}
              {pendingCount ? ` · ${pendingCount} por aprobar` : ""}
            </span>
          </li>
        ) : null}
      </ul>
    </section>
  );
};
