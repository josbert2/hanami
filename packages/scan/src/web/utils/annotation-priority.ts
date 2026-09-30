import type { AgentationAnnotation } from "./agentation-server";

export type AnnotationPriority = "normal" | "alta" | "urgente";

export interface PriorityOption {
  id: AnnotationPriority;
  label: string;
  color: string;
}

export const PRIORITY_ATTRIBUTE = "prioridad";
export const LABELS_ATTRIBUTE = "etiquetas";
export const DEFAULT_PRIORITY: AnnotationPriority = "normal";

export const PRIORITY_OPTIONS: Array<PriorityOption> = [
  { id: "normal", label: "Normal", color: "#999" },
  { id: "alta", label: "Alta", color: "#fbbf24" },
  { id: "urgente", label: "Urgente", color: "#f87171" },
];

export const ANNOTATION_LABELS = ["Bug", "Diseño", "Texto", "Mobile", "Datos"];

export const readPriority = (annotation: AgentationAnnotation): AnnotationPriority =>
  PRIORITY_OPTIONS.find((option) => option.id === annotation.attributes?.[PRIORITY_ATTRIBUTE])?.id ??
  DEFAULT_PRIORITY;

export const readLabels = (annotation: AgentationAnnotation) =>
  (annotation.attributes?.[LABELS_ATTRIBUTE] ?? "")
    .split(",")
    .map((label) => label.trim())
    .filter(Boolean);

export const getPriorityOption = (priority: AnnotationPriority) =>
  PRIORITY_OPTIONS.find((option) => option.id === priority) ?? PRIORITY_OPTIONS[0];
