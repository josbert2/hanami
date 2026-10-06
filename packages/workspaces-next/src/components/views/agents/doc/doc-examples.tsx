import { useLayoutEffect, useRef } from "react";
import type { Agent, AgentExample, ExampleField } from "../agents-types";
import { useSaveAgent } from "../use-save-agent";
import { newExampleId } from "../utils/new-example-id";
import { DocIcon } from "./doc-icon";
import { EditableText } from "./editable-text";

export const DocExamples = ({ agent }: { agent: Agent }) => {
  const saveAgent = useSaveAgent();
  const examples = agent.examples ?? [];
  const focusExampleId = useRef<string | null>(null);
  const sectionRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    if (!focusExampleId.current) return;
    const field = sectionRef.current?.querySelector<HTMLElement>(
      `[data-example="${focusExampleId.current}"] [data-example-field="ask"]`,
    );
    if (!field) return;
    focusExampleId.current = null;
    field.focus();
  });

  const saveField = (example: AgentExample, field: ExampleField, text: string) => {
    const next = examples.map((candidate) =>
      candidate.id === example.id ? { ...candidate, [field]: text } : candidate,
    );
    if (JSON.stringify(next) !== JSON.stringify(examples))
      void saveAgent(agent.id, { examples: next });
  };
  const addExample = () => {
    const id = newExampleId();
    focusExampleId.current = id;
    void saveAgent(agent.id, {
      examples: [...examples, { id, kind: "good", ask: "", answer: "", note: "" }],
    });
  };

  return (
    <section className="adoc-section" aria-labelledby="adoc-h-ej" ref={sectionRef}>
      <div className="adoc-section-head">
        <h2 id="adoc-h-ej">Ejemplos</h2>
        <span className="adoc-meta">Le muestran qué esperas</span>
        <span className="adoc-right">
          <button
            type="button"
            className="gh-fix is-quiet"
            data-example-add=""
            onClick={addExample}
          >
            <DocIcon name="add" extra="sm" />
            Agregar ejemplo
          </button>
        </span>
      </div>
      <div className="adoc-examples">
        {examples.length ? (
          examples.map((example) => (
            <article className="adoc-example" data-example={example.id} key={example.id}>
              <div className="adoc-example-top">
                <button
                  type="button"
                  className={`adoc-pill ${example.kind === "bad" ? "is-danger" : "is-success"}`}
                  data-example-kind={example.id}
                  title={`Cambiar a ${example.kind === "bad" ? "buen" : "mal"} uso`}
                  onClick={() =>
                    void saveAgent(agent.id, {
                      examples: examples.map((candidate) =>
                        candidate.id === example.id
                          ? { ...candidate, kind: candidate.kind === "bad" ? "good" : "bad" }
                          : candidate,
                      ),
                    })
                  }
                >
                  <i />
                  {example.kind === "bad" ? "Mal uso" : "Buen uso"}
                </button>
                <button
                  type="button"
                  className="adoc-icon is-danger"
                  data-example-delete={example.id}
                  aria-label="Borrar ejemplo"
                  onClick={() =>
                    void saveAgent(agent.id, {
                      examples: examples.filter((candidate) => candidate.id !== example.id),
                    })
                  }
                >
                  <DocIcon name="trash" />
                </button>
              </div>
              <p className="adoc-example-ask">
                Pedido:{" "}
                <EditableText
                  value={example.ask}
                  data-example-field="ask"
                  data-placeholder="lo que se le pidió"
                  onCommit={(text) => saveField(example, "ask", text)}
                />
              </p>
              <EditableText
                as="p"
                className="adoc-example-ans"
                value={example.answer}
                data-example-field="answer"
                data-placeholder="Lo que hizo (o lo que debió hacer)"
                onCommit={(text) => saveField(example, "answer", text)}
              />
              <EditableText
                as="p"
                className="adoc-example-note"
                value={example.note}
                data-example-field="note"
                data-placeholder="Por qué está bien o mal"
                onCommit={(text) => saveField(example, "note", text)}
              />
            </article>
          ))
        ) : (
          <>
            <article className="adoc-example is-ghost">
              <span className="adoc-pill is-success">
                <i />
                Buen uso
              </span>
              <p className="adoc-dim">Un pedido real y lo que esperas que haga.</p>
              <span className="adoc-ghost" style={{ width: "80%" }} />
              <span className="adoc-ghost" style={{ width: "56%" }} />
            </article>
            <article className="adoc-example is-ghost">
              <span className="adoc-pill is-danger">
                <i />
                Mal uso
              </span>
              <p className="adoc-dim">Lo que no quieres que repita.</p>
              <span className="adoc-ghost" style={{ width: "72%" }} />
              <span className="adoc-ghost" style={{ width: "48%" }} />
            </article>
          </>
        )}
      </div>
    </section>
  );
};
