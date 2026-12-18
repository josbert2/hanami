// Workflows: una cadena de pasos (skill, agente, app, instrucción o pausa) que corre uno tras otro en la misma
// sesión. Se lanzan con «/workflow:<id> <tarea>» desde el composer; al terminar cada corrida, el servidor manda el
// paso siguiente. Una pausa no corre nada: espera tu próximo mensaje en esa sesión y sigue cuando esa corrida termina.
// Definiciones en ~/.config/react-scan-lens/workflows.json; corridas en workflow-runs.json (sobreviven al reinicio).
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

const CONFIG_DIRECTORY = join(homedir(), ".config", "react-scan-lens");
const WORKFLOWS_FILE = join(CONFIG_DIRECTORY, "workflows.json");
const RUNS_FILE = join(CONFIG_DIRECTORY, "workflow-runs.json");
const RUNS_KEPT = 60;

export const WORKFLOW_PATTERN = /^\s*\/workflow:([a-z0-9-]+)\b\s*/i;
export const STEP_KINDS = ["skill", "agente", "app", "instruccion", "pausa"];

export class WorkflowError extends Error {}

const SEED = [
  {
    id: "bug-lens", name: "Bug visto en Lens", icon: "bug",
    description: "De la anotación al link para probar, sin saltarse la verificación.",
    steps: [
      { kind: "app", label: "Leer la anotación", detail: "agentation" },
      { kind: "skill", label: "Reproducir en el navegador", detail: "claude-in-chrome" },
      { kind: "skill", label: "Arreglar", detail: "systematic-debugging" },
      { kind: "skill", label: "Verificar", detail: "verification-before-completion" },
      { kind: "instruccion", label: "Decir dónde probar", prompt: "Cierra con el link exacto, los pasos para probarlo y dónde tocar." },
    ],
  },
  {
    id: "rediseno-ui", name: "Rediseño de UI", icon: "brush",
    description: "Mockup primero, código solo con la variante elegida.",
    steps: [
      { kind: "skill", label: "Mockup en 3 variantes", detail: "mockup" },
      { kind: "pausa", label: "Elegir variante" },
      { kind: "instruccion", label: "Implementar", prompt: "Pasa al código la variante que elegí, sin tocar lo que no hace falta." },
      { kind: "skill", label: "Revisar slop", detail: "impeccable", prompt: "Corre `impeccable detect` sobre lo que cambiaste y arregla lo que marque." },
      { kind: "instruccion", label: "Medir performance", prompt: "Mide la performance de lo que cambiaste y dilo en una línea." },
    ],
  },
  {
    id: "clonar-web", name: "Clonar una web", icon: "copy",
    description: "Ingeniería inversa, diseño, build y comparación con el original.",
    steps: [
      { kind: "app", label: "Recon", detail: "rea" },
      { kind: "skill", label: "Sistema de diseño", detail: "replica-design" },
      { kind: "skill", label: "Construir", detail: "replica-build" },
      { kind: "skill", label: "Comparar", detail: "replica-diff" },
    ],
  },
  {
    id: "video-hablado", name: "Video hablado", icon: "video",
    description: "El equipo Riser de punta a punta, con control de calidad al final.",
    steps: [
      { kind: "agente", label: "Cortes y cámara", detail: "riser-editor" },
      { kind: "agente", label: "Callouts y subtítulos", detail: "riser-motion" },
      { kind: "agente", label: "Mezcla de audio", detail: "riser-audio" },
      { kind: "agente", label: "Control de calidad", detail: "riser-qc" },
    ],
  },
  {
    id: "subir-vps", name: "Subir a vault-vps", icon: "cloud",
    description: "Revisa, construye y espera tu OK antes de desplegar.",
    steps: [
      { kind: "skill", label: "Revisar el cambio", detail: "code-review" },
      { kind: "instruccion", label: "Build", prompt: "Corre el build del proyecto y arregla lo que falle." },
      { kind: "pausa", label: "Confirmar deploy" },
      { kind: "instruccion", label: "Deploy", detail: "./deploy.sh", prompt: "Despliega en vault-vps con el script del proyecto." },
      { kind: "skill", label: "Probar el link en vivo", detail: "claude-in-chrome" },
    ],
  },
];

const writeJson = (filePath, value) => {
  mkdirSync(dirname(filePath), { recursive: true });
  const temporary = `${filePath}.${process.pid}.tmp`;
  writeFileSync(temporary, `${JSON.stringify(value, null, 2)}\n`);
  renameSync(temporary, filePath);
};

const readJson = (filePath, fallback) => {
  try {
    return JSON.parse(readFileSync(filePath, "utf8"));
  } catch {
    return fallback;
  }
};

const slugOf = (text) =>
  String(text ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "workflow";

const cleanStep = (step, index) => {
  const kind = STEP_KINDS.includes(step?.kind) ? step.kind : "instruccion";
  const label = String(step?.label ?? "").trim().slice(0, 80);
  if (!label) throw new WorkflowError(`El paso ${index + 1} necesita un nombre`);
  const detail = String(step?.detail ?? "").trim().slice(0, 80);
  const prompt = String(step?.prompt ?? "").trim().slice(0, 2000);
  return { id: String(step?.id || `p${index + 1}-${slugOf(label)}`), kind, label, ...(detail ? { detail } : {}), ...(prompt ? { prompt } : {}) };
};

const withStepIds = (workflow) => ({ ...workflow, steps: workflow.steps.map((step, index) => ({ id: step.id ?? `p${index + 1}-${slugOf(step.label)}`, ...step })) });

export const listWorkflows = () => {
  if (!existsSync(WORKFLOWS_FILE)) writeJson(WORKFLOWS_FILE, SEED.map((workflow) => ({ ...withStepIds(workflow), createdAt: Date.now() })));
  const stored = readJson(WORKFLOWS_FILE, []);
  return Array.isArray(stored) ? stored : [];
};

export const getWorkflow = (id) => {
  const workflow = listWorkflows().find((candidate) => candidate.id === id);
  if (!workflow) throw new WorkflowError(`No existe el workflow «${id}»`);
  return workflow;
};

export const saveWorkflow = (input) => {
  const name = String(input?.name ?? "").trim().slice(0, 60);
  if (!name) throw new WorkflowError("Ponle un nombre al workflow");
  const steps = Array.isArray(input?.steps) ? input.steps.slice(0, 12).map(cleanStep) : [];
  if (!steps.length) throw new WorkflowError("Agrega al menos un paso");
  const workflows = listWorkflows();
  const existing = input.id ? workflows.find((candidate) => candidate.id === input.id) : null;
  let id = existing?.id ?? slugOf(name);
  if (!existing) for (let n = 2; workflows.some((candidate) => candidate.id === id); n += 1) id = `${slugOf(name)}-${n}`;
  const workflow = {
    id, name, steps,
    icon: String(input.icon ?? existing?.icon ?? "flow").slice(0, 20),
    description: String(input.description ?? "").trim().slice(0, 200),
    createdAt: existing?.createdAt ?? Date.now(),
    updatedAt: Date.now(),
  };
  writeJson(WORKFLOWS_FILE, existing ? workflows.map((candidate) => (candidate.id === id ? workflow : candidate)) : [...workflows, workflow]);
  return workflow;
};

export const deleteWorkflow = (id) => {
  const workflows = listWorkflows();
  if (!workflows.some((candidate) => candidate.id === id)) throw new WorkflowError(`No existe el workflow «${id}»`);
  writeJson(WORKFLOWS_FILE, workflows.filter((candidate) => candidate.id !== id));
};

// «/workflow:<id>» en el menú «/», antes que los comandos y skills.
export const workflowCommands = () =>
  listWorkflows().map((workflow) => ({
    name: `workflow:${workflow.id}`,
    description: `${workflow.name} · ${workflow.steps.map((step) => step.label).join(" → ")}`,
    source: "Workflow",
  }));

const stepInstruction = (step) => {
  const how =
    step.kind === "skill" && step.detail ? `Usa la skill \`${step.detail}\` (herramienta Skill).`
    : step.kind === "agente" && step.detail ? `Pásaselo al subagente \`${step.detail}\` (herramienta Agent) y trae lo que devuelva.`
    : step.kind === "app" && step.detail ? `Usa las herramientas de \`${step.detail}\` (MCP).`
    : step.detail ? `Referencia: ${step.detail}.`
    : "";
  return [how, step.prompt].filter(Boolean).join("\n");
};

const stepPrompt = (wfRun, index) => {
  const step = wfRun.steps[index];
  const runnable = wfRun.steps.filter((candidate) => candidate.kind !== "pausa").length;
  const next = wfRun.steps.slice(index + 1).map((candidate) => candidate.label);
  return [
    `Workflow «${wfRun.name}» · paso ${index + 1} de ${wfRun.steps.length}: ${step.label}`,
    index === 0 || runnable === 1 ? `Tarea: ${wfRun.task || "(sin texto: usa el contexto de la sesión)"}` : `Sigue con la misma tarea: ${wfRun.task || "la de esta sesión"}`,
    stepInstruction(step),
    next.length
      ? `Haz solo este paso y termina con un resumen corto de lo que dejaste. Los siguientes pasos llegan solos después: ${next.join(" → ")}.${wfRun.steps[index + 1]?.kind === "pausa" ? " El próximo es una pausa: termina con la pregunta concreta que necesitas que conteste." : ""}`
      : "Es el último paso: cierra el workflow con lo que quedó hecho.",
  ].filter(Boolean).join("\n\n");
};

const publicRun = (wfRun) => {
  const { runId, ...rest } = wfRun;
  return { ...rest, runId };
};

// El motor: recibe startRun y broadcast del servidor.
export const createWorkflowEngine = ({ startRun, findWorkspace, broadcast, stopRun }) => {
  let wfRuns = readJson(RUNS_FILE, []);
  if (!Array.isArray(wfRuns)) wfRuns = [];
  // Las corridas viven en memoria: si el servidor se reinició con un paso corriendo, ese paso murió.
  // Lo marca cortado para que la barra ofrezca reintentarlo en vez de quedarse «Trabajando» para siempre.
  for (const wfRun of wfRuns) {
    if (wfRun.status !== "running" && !(wfRun.status === "paused" && wfRun.runId)) continue;
    const step = wfRun.steps[wfRun.current];
    if (step?.state === "running") step.state = "stopped";
    Object.assign(wfRun, { status: "stopped", runId: null, replyRunId: null, endedAt: Date.now(), error: "Se cortó al reiniciar el servidor" });
  }
  const save = () => {
    wfRuns = wfRuns.slice(-RUNS_KEPT);
    writeJson(RUNS_FILE, wfRuns);
  };
  const changed = (wfRun) => {
    wfRun.updatedAt = Date.now();
    save();
    broadcast({ type: "workflow", workflowRun: publicRun(wfRun) });
  };
  const isActive = (wfRun) => ["running", "waiting", "paused"].includes(wfRun.status);

  const runStep = (wfRun, index) => {
    const workspace = findWorkspace(wfRun.workspaceId);
    if (!workspace) {
      wfRun.status = "error";
      wfRun.error = "El workspace ya no existe";
      return changed(wfRun);
    }
    wfRun.current = index;
    wfRun.steps.forEach((step, stepIndex) => {
      if (stepIndex === index) step.state = step.kind === "pausa" ? "waiting" : "running";
    });
    if (wfRun.steps[index].kind === "pausa") {
      wfRun.status = "waiting";
      wfRun.runId = null;
      changed(wfRun);
      return null;
    }
    const liveRun = startRun({ workspace, sessionId: wfRun.sessionId, text: stepPrompt(wfRun, index), images: [], ...wfRun.settings });
    wfRun.status = "running";
    wfRun.runId = liveRun.id;
    changed(wfRun);
    return liveRun;
  };

  const advance = (wfRun) => {
    const next = wfRun.current + 1;
    if (next >= wfRun.steps.length) {
      wfRun.status = "done";
      wfRun.endedAt = Date.now();
      wfRun.runId = null;
      return changed(wfRun);
    }
    runStep(wfRun, next);
  };

  return {
    list: ({ sessionId, workspaceId } = {}) =>
      wfRuns.filter((wfRun) => (!sessionId || wfRun.sessionId === sessionId) && (!workspaceId || wfRun.workspaceId === workspaceId)).map(publicRun),

    // «/workflow:<id> tarea» → corre el primer paso y devuelve esa corrida (la respuesta del composer no cambia).
    start: ({ workspace, sessionId, text, images, settings }) => {
      const match = WORKFLOW_PATTERN.exec(text);
      const workflow = getWorkflow(match[1].toLowerCase());
      const wfRun = {
        id: crypto.randomUUID(),
        workflowId: workflow.id,
        name: workflow.name,
        icon: workflow.icon,
        workspaceId: workspace.id,
        sessionId: sessionId || null,
        task: text.replace(WORKFLOW_PATTERN, "").trim(),
        settings,
        steps: workflow.steps.map((step) => ({ ...step, state: "pending" })),
        current: 0,
        status: "running",
        startedAt: Date.now(),
      };
      // La primera pausa no tiene sentido: si arranca con una, la salta.
      let first = 0;
      while (wfRun.steps[first]?.kind === "pausa") wfRun.steps[first++].state = "skipped";
      if (first >= wfRun.steps.length) throw new WorkflowError("El workflow no tiene pasos que correr");
      // Si la sesión está ocupada startRun tira y no queda nada registrado: ni la corrida nueva ni la vieja detenida.
      const liveRun = startRun({ workspace, sessionId: wfRun.sessionId, text: stepPrompt(wfRun, first), images, ...settings });
      // Un workflow nuevo en la misma sesión reemplaza al que estaba a medias.
      for (const old of wfRuns) if (old.sessionId && old.sessionId === sessionId && isActive(old)) Object.assign(old, { status: "stopped", runId: null, endedAt: Date.now() });
      wfRuns.push(wfRun);
      Object.assign(wfRun, { current: first, runId: liveRun.id });
      wfRun.steps[first].state = "running";
      changed(wfRun);
      return liveRun;
    },

    // Llamado desde endRun: el paso terminó; sigue, se queda esperando o se corta.
    onRunEnded: (liveRun, finalState) => {
      const waiting = wfRuns.find((candidate) => candidate.status === "waiting" && candidate.sessionId && candidate.sessionId === liveRun.sessionId && candidate.replyRunId === liveRun.id);
      const wfRun = waiting ?? wfRuns.find((candidate) => candidate.runId === liveRun.id && isActive(candidate));
      if (!wfRun) return;
      if (!wfRun.sessionId && liveRun.sessionId) wfRun.sessionId = liveRun.sessionId;
      const step = wfRun.steps[wfRun.current];
      if (finalState !== "finished") {
        step.state = finalState === "error" ? "error" : "stopped";
        wfRun.status = finalState === "error" ? "error" : "stopped";
        wfRun.runId = null;
        wfRun.replyRunId = null;
        wfRun.endedAt = Date.now();
        return changed(wfRun);
      }
      step.state = "done";
      wfRun.replyRunId = null;
      if (wfRun.status === "paused") {
        wfRun.runId = null;
        return changed(wfRun);
      }
      setTimeout(() => advance(wfRun), 1200);
    },

    // Tu mensaje en una sesión con una pausa abierta es la respuesta: cuando esa corrida termina, sigue el workflow.
    onUserMessage: (liveRun) => {
      const wfRun = wfRuns.find((candidate) => candidate.status === "waiting" && candidate.sessionId && candidate.sessionId === liveRun.sessionId);
      if (!wfRun) return;
      wfRun.replyRunId = liveRun.id;
      changed(wfRun);
    },

    control: (id, action) => {
      const wfRun = wfRuns.find((candidate) => candidate.id === id);
      if (!wfRun) throw new WorkflowError("No encontré esa corrida del workflow");
      if (action === "stop") {
        if (wfRun.runId) stopRun?.(wfRun.runId);
        Object.assign(wfRun, { status: "stopped", runId: null, endedAt: Date.now() });
        if (wfRun.steps[wfRun.current]?.state === "running" || wfRun.steps[wfRun.current]?.state === "waiting") wfRun.steps[wfRun.current].state = "stopped";
      } else if (action === "pause") {
        if (wfRun.status !== "running") throw new WorkflowError("Solo se pausa mientras corre");
        wfRun.status = "paused";
      } else if (action === "resume") {
        if (wfRun.status !== "paused") throw new WorkflowError("No está en pausa");
        // Si el paso aún corre, al terminar sigue solo; si ya terminó, arranca el siguiente.
        wfRun.status = "running";
        if (!wfRun.runId || wfRun.steps[wfRun.current].state === "done") {
          changed(wfRun);
          return publicRun(advance(wfRun) ?? wfRun);
        }
      } else if (action === "skip") {
        if (wfRun.status === "running") throw new WorkflowError("Espera a que termine el paso o pausa antes de saltar");
        if (!isActive(wfRun)) throw new WorkflowError("El workflow ya terminó");
        wfRun.steps[wfRun.current].state = "skipped";
        wfRun.status = "running";
        wfRun.replyRunId = null;
        changed(wfRun);
        advance(wfRun);
        return publicRun(wfRun);
      } else if (action === "retry" || action === "restart") {
        // «retry» vuelve a correr el paso donde quedó; «restart» empieza desde el primero.
        // Si figura en marcha (o quedó colgado tras un reinicio), corta ese paso antes: suelta el runId primero
        // para que onRunEnded no lo encuentre y lo dé por detenido.
        if (isActive(wfRun)) {
          const oldRunId = wfRun.runId;
          wfRun.runId = null;
          if (oldRunId) stopRun?.(oldRunId);
        }
        let from = action === "retry" ? wfRun.current : 0;
        if (action === "restart") {
          wfRun.steps.forEach((step) => (step.state = "pending"));
          while (wfRun.steps[from]?.kind === "pausa") wfRun.steps[from++].state = "skipped";
          if (from >= wfRun.steps.length) throw new WorkflowError("El workflow no tiene pasos que correr");
          wfRun.startedAt = Date.now();
        }
        Object.assign(wfRun, { status: "running", endedAt: undefined, error: undefined, replyRunId: null });
        // Un workflow nuevo en la misma sesión reemplaza al que estaba a medias, igual que al empezar uno.
        for (const other of wfRuns) if (other !== wfRun && other.sessionId && other.sessionId === wfRun.sessionId && isActive(other)) Object.assign(other, { status: "stopped", endedAt: Date.now() });
        runStep(wfRun, from);
        return publicRun(wfRun);
      } else {
        throw new WorkflowError("Acción desconocida");
      }
      changed(wfRun);
      return publicRun(wfRun);
    },
  };
};
