export type RequirementMode = "pulir" | "detallar" | "tecnico" | "criterios" | "preguntar";

export interface RequirementModeOption {
  value: RequirementMode;
  label: string;
  description: string;
  resultLabel: string;
  acceptLabel: string;
  appendsToComment: boolean;
}

export const DEFAULT_REQUIREMENT_MODE: RequirementMode = "detallar";

export const REQUIREMENT_MODES: Array<RequirementModeOption> = [
  {
    value: "pulir",
    label: "Pulir",
    description: "Mismo pedido, mejor escrito. No agrega nada que no dijiste.",
    resultLabel: "Versión pulida",
    acceptLabel: "Usar esta versión",
    appendsToComment: false,
  },
  {
    value: "detallar",
    label: "Detallar",
    description: "Deja explícito qué elemento cambia, qué cambia y cómo debe quedar.",
    resultLabel: "Versión detallada",
    acceptLabel: "Usar esta versión",
    appendsToComment: false,
  },
  {
    value: "tecnico",
    label: "Técnico",
    description: "Baja el pedido a CSS y componentes concretos con los estilos del elemento.",
    resultLabel: "Versión técnica",
    acceptLabel: "Usar esta versión",
    appendsToComment: false,
  },
  {
    value: "criterios",
    label: "Criterios",
    description: "Convierte el pedido en criterios de aceptación que se comprueban uno por uno.",
    resultLabel: "Criterios de aceptación",
    acceptLabel: "Usar esta versión",
    appendsToComment: false,
  },
  {
    value: "preguntar",
    label: "Preguntar",
    description: "No reescribe: devuelve las preguntas que faltan responder.",
    resultLabel: "Preguntas para completar",
    acceptLabel: "Agregar al comentario",
    appendsToComment: true,
  },
];

export const getRequirementMode = (mode: RequirementMode) =>
  REQUIREMENT_MODES.find((option) => option.value === mode) ?? REQUIREMENT_MODES[1];
