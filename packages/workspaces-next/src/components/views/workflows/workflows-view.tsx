import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { useLiveEvent } from "@/live/use-live-event";
import { WorkflowHistory } from "./workflow-history";
import { WfIcon } from "./workflow-icons";
import { deleteWorkflow, hueOf, kindOf, STEP_KINDS, saveWorkflow, type StepKind, type Workflow, type WorkflowStep, useWorkflowsViewStore, workflowRunsAllQuery, workflowsQuery } from "./workflows-api";
import "@/styles/workflows.css";

// Workflows: la lista de cadenas de pasos y su editor. Se usan en el composer con «/workflow:<id> tarea».
// La lista es la Variante 2 · Pista de manual-20261217-workflows-premium: una fila por workflow, los pasos de izquierda a derecha.
export const WorkflowsView = () => {
  const queryClient = useQueryClient();
  const workflows = useQuery(workflowsQuery);
  const { editing, edit, tab, setTab } = useWorkflowsViewStore();
  const runCount = useQuery(workflowRunsAllQuery).data?.length ?? 0;
  useLiveEvent("workflows", () => void queryClient.invalidateQueries({ queryKey: ["workflows"] }));
  if (editing) {
    const workflow = editing === "nuevo" ? null : (workflows.data ?? []).find((candidate) => candidate.id === editing) ?? null;
    if (editing !== "nuevo" && !workflow && workflows.isPending) return <section className="wf-view" />;
    return (
      <section className="wf-view">
        <WorkflowEditor key={editing} workflow={workflow} onClose={() => edit(null)} />
      </section>
    );
  }
  return (
    <section className="wf-view">
      <div className="wk-view">
        <header className="wk-head">
          <div>
            <h1>Workflows</h1>
            <p>
              Pasos que Claude hace uno tras otro en la misma sesión. En el composer escribe <kbd>/workflow</kbd> y elige uno.
            </p>
          </div>
          <button type="button" className="wk-btn wk-btn-primary" onClick={() => edit("nuevo")}>
            <WfIcon name="add" size={16} />
            Nuevo workflow
          </button>
        </header>
        <div className="wk-tabs" role="tablist" aria-label="Vista">
          <button type="button" role="tab" aria-selected={tab === "workflows"} onClick={() => setTab("workflows")}>
            Workflows
            <span>{workflows.data?.length ?? 0}</span>
          </button>
          <button type="button" role="tab" aria-selected={tab === "historial"} onClick={() => setTab("historial")}>
            Historial
            <span>{runCount}</span>
          </button>
        </div>
        {tab === "historial" ? (
          <WorkflowHistory />
        ) : (
          <div className="wk-rows">
            {workflows.isPending
              ? [0, 1, 2].map((index) => <div key={index} className="wk-card wk-track-row is-skeleton" />)
              : (workflows.data ?? []).map((workflow) => <TrackRow key={workflow.id} workflow={workflow} onOpen={() => edit(workflow.id)} />)}
            {workflows.isPending ? null : <NewRow onCreate={() => edit("nuevo")} />}
          </div>
        )}
      </div>
    </section>
  );
};


// La entrada corre una sola vez al verse (data-in); la luz del hover se pausa fuera de pantalla (data-play).
const useInView = <T extends HTMLElement>() => {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        const visible = Boolean(entry?.isIntersecting);
        setInView(visible);
        if (visible) setSeen(true);
      },
      { threshold: 0.15 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return { ref, dataIn: seen ? "1" : undefined, dataPlay: inView ? "1" : "0" };
};

const TrackRow = ({ workflow, onOpen }: { workflow: Workflow; onOpen: () => void }) => {
  const { ref, dataIn, dataPlay } = useInView<HTMLElement>();
  return (
    <article ref={ref} className="wk-card wk-track-row" data-in={dataIn} data-play={dataPlay} style={{ "--hue": hueOf(workflow.icon), "--n": Math.max(workflow.steps.length, 1) } as CSSProperties}>
      <div className="wk-track-side">
        <button type="button" className="wk-card-open" aria-label={`Editar ${workflow.name}`} onClick={onOpen}>
          <span className="wk-card-top">
            <span className="wk-glyph">
              <WfIcon name={workflow.icon} size={18} />
            </span>
            <span className="wk-card-title">
              <b>{workflow.name}</b>
              <small>{workflow.steps.length === 1 ? "1 paso" : `${workflow.steps.length} pasos`}</small>
            </span>
          </span>
          {workflow.description ? <span className="wk-desc">{workflow.description}</span> : null}
        </button>
        <div className="wk-cmd-row">
          <code className="wk-cmd">
            <span>/workflow:</span>
            {workflow.id}
          </code>
          <CopyCommand id={workflow.id} />
        </div>
      </div>
      <ol className="wk-track">
        <span className="wk-track-beam" aria-hidden="true" />
        {workflow.steps.map((step, index) => {
          const kind = kindOf(step.kind);
          return (
            <li key={step.id} data-kind={step.kind} style={{ "--i": index } as CSSProperties}>
              <span className="wk-stop">
                <WfIcon name={kind.icon} size={15} />
              </span>
              <span className="wk-step-label">{step.label}</span>
              {step.kind === "pausa" ? (
                <span className="wk-pill" data-tone="warning">Espera tu OK</span>
              ) : (
                <span className="wk-meta">
                  <span>{kind.label}</span>
                  {step.detail ? <code>{step.detail}</code> : null}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </article>
  );
};

// Crear: con la forma de una fila de workflow, y los cinco tipos de paso como pista.
const NewRow = ({ onCreate }: { onCreate: () => void }) => (
  <article className="wk-card wk-track-row wk-new">
    <div className="wk-track-side">
      <span className="wk-card-top">
        <span className="wk-glyph is-new">
          <WfIcon name="add" size={18} />
        </span>
        <span className="wk-card-title">
          <b>Crear workflow</b>
          <small>Elige los pasos y su orden</small>
        </span>
      </span>
      <button type="button" className="wk-btn wk-btn-soft" onClick={onCreate}>
        <WfIcon name="add" size={16} />
        Crear workflow
      </button>
    </div>
    <ol className="wk-track is-kinds" style={{ "--n": STEP_KINDS.length } as CSSProperties}>
      {STEP_KINDS.map((kind) => (
        <li key={kind.id} data-kind={kind.id}>
          <span className="wk-stop">
            <WfIcon name={kind.icon} size={15} />
          </span>
          <span className="wk-step-label">{kind.label}</span>
          <span className="wk-meta">{kind.hint}</span>
        </li>
      ))}
    </ol>
  </article>
);

// Copiar: no se deshabilita, el icono pasa a check y la burbuja es la región viva.
const CopyCommand = ({ id }: { id: string }) => {
  const [copied, setCopied] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const copy = () => {
    void navigator.clipboard
      ?.writeText(`/workflow:${id} `)
      .catch(() => undefined)
      .finally(() => {
        window.clearTimeout(timer.current);
        setCopied(true);
        timer.current = window.setTimeout(() => setCopied(false), 1600);
      });
  };
  return (
    <span className="wk-copy">
      <button type="button" className="wk-btn wk-btn-icon" data-copied={copied || undefined} aria-label={`Copiar comando /workflow:${id}`} onClick={copy}>
        <span className="wk-swap">
          <WfIcon name="docCopy" size={16} />
          <WfIcon name="copied" size={16} />
        </span>
      </button>
      <span className="wk-tip" role="status">
        {copied ? "Copiado" : ""}
      </span>
    </span>
  );
};

type DraftStep = Partial<WorkflowStep> & { key: string; kind: StepKind; label: string };

const ICON_CHOICES = ["flow", "bug", "brush", "copy", "video", "cloud", "skills", "bot"];

const WorkflowEditor = ({ workflow, onClose }: { workflow: Workflow | null; onClose: () => void }) => {
  const queryClient = useQueryClient();
  const [name, setName] = useState(workflow?.name ?? "");
  const [description, setDescription] = useState(workflow?.description ?? "");
  const [icon, setIcon] = useState(workflow?.icon ?? "flow");
  const [steps, setSteps] = useState<DraftStep[]>(() => (workflow?.steps ?? []).map((step) => ({ ...step, key: step.id })));
  const [adding, setAdding] = useState(!workflow);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [dragKey, setDragKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const update = (key: string, fields: Partial<DraftStep>) => setSteps((current) => current.map((step) => (step.key === key ? { ...step, ...fields } : step)));
  const add = (kind: StepKind) => {
    const key = crypto.randomUUID();
    setSteps((current) => [...current, { key, kind, label: kind === "pausa" ? "Esperar mi respuesta" : "" }]);
    setOpenKey(key);
    setAdding(false);
  };
  const moveTo = (fromKey: string, toKey: string) =>
    setSteps((current) => {
      const from = current.findIndex((step) => step.key === fromKey);
      const to = current.findIndex((step) => step.key === toKey);
      if (from < 0 || to < 0 || from === to) return current;
      const next = [...current];
      const [moved] = next.splice(from, 1);
      if (!moved) return current;
      next.splice(to, 0, moved);
      return next;
    });

  const save = async () => {
    setError(null);
    setIsSaving(true);
    try {
      await saveWorkflow({ id: workflow?.id, name, description, icon, steps: steps.map(({ key: _key, ...step }) => step) });
      await queryClient.invalidateQueries({ queryKey: ["workflows"] });
      onClose();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : String(saveError));
    } finally {
      setIsSaving(false);
    }
  };

  const remove = async () => {
    if (!workflow) return;
    if (!confirmDelete) return setConfirmDelete(true);
    await deleteWorkflow(workflow.id);
    await queryClient.invalidateQueries({ queryKey: ["workflows"] });
    onClose();
  };

  return (
    <div className="wf-editor">
      <header className="wf-editor-head">
        <button type="button" className="wf-link" onClick={onClose}>
          ← Workflows
        </button>
        <span className="wf-spacer" />
        {workflow ? (
          <button type="button" className={confirmDelete ? "wf-link is-danger" : "wf-link"} onClick={() => void remove()} onBlur={() => setConfirmDelete(false)}>
            {confirmDelete ? "¿Eliminar? Toca otra vez" : "Eliminar"}
          </button>
        ) : null}
      </header>
      <div className="wf-editor-card">
        <div className="wf-editor-title">
          <div className="wf-icon-pick" role="radiogroup" aria-label="Icono">
            {ICON_CHOICES.map((choice) => (
              <button key={choice} type="button" role="radio" aria-checked={icon === choice} aria-label={choice} onClick={() => setIcon(choice)}>
                <WfIcon name={choice} size={15} />
              </button>
            ))}
          </div>
          <input className="wf-editor-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Nombre del workflow" aria-label="Nombre" autoFocus={!workflow} />
          <input className="wf-editor-desc" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Para qué sirve, en una línea" aria-label="Descripción" />
        </div>

        <ol className="wf-editor-steps">
          {steps.map((step, index) => {
            const kind = kindOf(step.kind);
            const isOpen = openKey === step.key;
            return (
              <li
                key={step.key}
                className="wf-editor-step"
                data-open={isOpen || undefined}
                data-dragging={dragKey === step.key || undefined}
                onDragOver={(event) => {
                  if (!dragKey) return;
                  event.preventDefault();
                  moveTo(dragKey, step.key);
                }}
              >
                <div className="wf-editor-row">
                  <span
                    className="wf-grip"
                    draggable
                    aria-label="Arrastrar para ordenar"
                    onDragStart={(event) => {
                      event.dataTransfer.effectAllowed = "move";
                      setDragKey(step.key);
                    }}
                    onDragEnd={() => setDragKey(null)}
                  >
                    <WfIcon name="drag" size={14} />
                  </span>
                  <span className="wf-n">{index + 1}</span>
                  <input className="wf-step-label" value={step.label} onChange={(event) => update(step.key, { label: event.target.value })} placeholder="Qué hace este paso" aria-label={`Nombre del paso ${index + 1}`} />
                  <button type="button" className="wf-kind" data-kind={step.kind} onClick={() => setOpenKey(isOpen ? null : step.key)} aria-expanded={isOpen}>
                    <WfIcon name={kind.icon} size={11} />
                    {step.detail || kind.label}
                  </button>
                  <button type="button" className="wf-icon-btn" aria-label={`Quitar ${step.label || `paso ${index + 1}`}`} onClick={() => setSteps((current) => current.filter((candidate) => candidate.key !== step.key))}>
                    <WfIcon name="close" size={10} />
                  </button>
                </div>
                {isOpen ? (
                  <div className="wf-step-more">
                    <div className="wf-seg" role="radiogroup" aria-label="Tipo de paso">
                      {STEP_KINDS.map((candidate) => (
                        <button key={candidate.id} type="button" role="radio" aria-checked={step.kind === candidate.id} onClick={() => update(step.key, { kind: candidate.id })}>
                          {candidate.label}
                        </button>
                      ))}
                    </div>
                    {kind.detailHint ? (
                      <label className="wf-field">
                        <span>{kind.label === "App" ? "App" : kind.label === "Agente" ? "Subagente" : "Skill"}</span>
                        <input value={step.detail ?? ""} onChange={(event) => update(step.key, { detail: event.target.value })} placeholder={kind.detailHint} />
                      </label>
                    ) : null}
                    {step.kind !== "pausa" ? (
                      <label className="wf-field">
                        <span>Instrucción extra (opcional)</span>
                        <textarea rows={2} value={step.prompt ?? ""} onChange={(event) => update(step.key, { prompt: event.target.value })} placeholder="Lo que Claude tiene que tener en cuenta en este paso" />
                      </label>
                    ) : (
                      <p className="wf-step-hint">El workflow se detiene acá. Tu próximo mensaje en la sesión es la respuesta y después sigue solo.</p>
                    )}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>

        {adding ? (
          <div className="wf-add-menu">
            {STEP_KINDS.map((candidate) => (
              <button key={candidate.id} type="button" onClick={() => add(candidate.id)}>
                <WfIcon name={candidate.icon} size={14} />
                {candidate.label}
                <small>{candidate.hint}</small>
              </button>
            ))}
          </div>
        ) : (
          <button type="button" className="wf-add" onClick={() => setAdding(true)}>
            <WfIcon name="add" size={14} />
            Agregar paso
          </button>
        )}

        <footer className="wf-editor-foot">
          {error ? <span className="wf-error">{error}</span> : <code>/workflow:{workflow?.id ?? "…"}</code>}
          <span className="wf-spacer" />
          <button type="button" className="wf-btn" onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className="wf-btn wf-btn-primary" disabled={isSaving} onClick={() => void save()}>
            {isSaving ? "Guardando…" : "Guardar workflow"}
          </button>
        </footer>
      </div>
    </div>
  );
};
