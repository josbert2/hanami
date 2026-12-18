import { queryOptions } from "@tanstack/react-query";
import { create } from "zustand";
import { apiRequest } from "@/api/client";

// Workflows (packages/workspaces/workflows.mjs): cadenas de pasos que corren una tras otra en la misma sesión.
export type StepKind = "skill" | "agente" | "app" | "instruccion" | "pausa";
export type StepState = "pending" | "running" | "waiting" | "done" | "skipped" | "stopped" | "error";

export interface WorkflowStep {
  id: string;
  kind: StepKind;
  label: string;
  detail?: string;
  prompt?: string;
}

export interface Workflow {
  id: string;
  name: string;
  icon: string;
  description: string;
  steps: WorkflowStep[];
  createdAt?: number;
  updatedAt?: number;
}

export interface WorkflowRun {
  id: string;
  workflowId: string;
  name: string;
  icon: string;
  workspaceId: string;
  sessionId: string | null;
  task: string;
  steps: (WorkflowStep & { state: StepState })[];
  current: number;
  status: "running" | "waiting" | "paused" | "done" | "stopped" | "error";
  startedAt: number;
  updatedAt?: number;
  endedAt?: number;
  runId: string | null;
}

export const STEP_KINDS: { id: StepKind; label: string; icon: string; hint: string; detailHint?: string }[] = [
  { id: "skill", label: "Skill", icon: "skills", hint: "Corre una skill", detailHint: "mockup, impeccable, code-review…" },
  { id: "agente", label: "Agente", icon: "bot", hint: "Se lo pasa a un subagente", detailHint: "riser-qc, revisor, tester…" },
  { id: "app", label: "App", icon: "flow", hint: "Usa una app conectada (MCP)", detailHint: "agentation, rea, doop…" },
  { id: "instruccion", label: "Instrucción", icon: "edit", hint: "Un texto que Claude sigue tal cual" },
  { id: "pausa", label: "Pausa", icon: "pause", hint: "Espera tu respuesta para seguir" },
];

const INSTRUCCION = { id: "instruccion" as StepKind, label: "Instrucción", icon: "edit", hint: "Un texto que Claude sigue tal cual", detailHint: undefined as string | undefined };
export const kindOf = (kind: StepKind) => STEP_KINDS.find((candidate) => candidate.id === kind) ?? INSTRUCCION;

export const workflowsQuery = queryOptions({ queryKey: ["workflows"], queryFn: ({ signal }) => apiRequest<Workflow[]>("/workflows", { signal }) });

export const workflowRunsQuery = (sessionId: string | null) =>
  queryOptions({
    queryKey: ["workflow-runs", sessionId],
    queryFn: ({ signal }) => apiRequest<WorkflowRun[]>(`/workflow-runs?sessionId=${encodeURIComponent(sessionId ?? "")}`, { signal }),
    enabled: Boolean(sessionId),
  });

// Todas las corridas, de todos los workspaces: el historial de la vista Workflows.
export const workflowRunsAllQuery = queryOptions({ queryKey: ["workflow-runs", "todas"], queryFn: ({ signal }) => apiRequest<WorkflowRun[]>("/workflow-runs", { signal }) });

export const saveWorkflow = (workflow: Omit<Partial<Workflow>, "steps"> & { name: string; steps: Partial<WorkflowStep>[] }) =>
  workflow.id
    ? apiRequest<Workflow>(`/workflows/${encodeURIComponent(workflow.id)}`, { method: "PUT", body: workflow })
    : apiRequest<Workflow>("/workflows", { method: "POST", body: workflow });

export const deleteWorkflow = (id: string) => apiRequest<{ ok: true }>(`/workflows/${encodeURIComponent(id)}`, { method: "DELETE" });

export type WorkflowAction = "pause" | "resume" | "skip" | "stop" | "retry" | "restart";

export const controlWorkflowRun = (id: string, action: WorkflowAction) =>
  apiRequest<WorkflowRun>(`/workflow-runs/${encodeURIComponent(id)}/${action}`, { method: "POST" });

// El color de cada workflow sale de su icono y no rellena nada: tiñe el icono, el primer paso y un resplandor quieto.
const HUES: Record<string, string> = {
  bug: "255 128 181",
  brush: "255 182 128",
  copy: "138 192 255",
  video: "190 168 255",
  cloud: "126 222 178",
  skills: "236 206 120",
  bot: "128 222 230",
};
export const hueOf = (icon: string) => HUES[icon] ?? "255 128 181";

// Qué workflow está abierto en el editor: null = la lista, "nuevo" = uno nuevo.
interface WorkflowsViewState {
  editing: string | null;
  edit: (id: string | null) => void;
  tab: "workflows" | "historial";
  setTab: (tab: "workflows" | "historial") => void;
}
export const useWorkflowsViewStore = create<WorkflowsViewState>((set) => ({ editing: null, edit: (editing) => set({ editing }), tab: "workflows", setTab: (tab) => set({ tab }) }));
