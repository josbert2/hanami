import type { AgentationAnnotation } from "./agentation-server";
import { updateAnnotationAttributes } from "./agentation-server";

export interface DesignReference {
  id: number;
  app: string;
  plataforma: string;
  titulo: string;
  tipo: string;
  flujo: string;
  imagen: string;
  miniatura: string;
}

export const DESIGN_REFERENCES_PATH = "/__react-scan/referencias";
export const DESIGN_REFERENCES_ATTRIBUTE = "referenciasDiseno";

const formatReferences = (references: Array<DesignReference>) =>
  [
    "**Referencias de diseño elegidas (pantallas reales de la librería mobbin-clone-pro, ábrelas con Read):**",
    ...references.map(
      (reference) =>
        `- ${reference.app} · ${reference.titulo}${reference.flujo ? ` (flujo: ${reference.flujo})` : ""} · id ${reference.id} · ${reference.imagen}`,
    ),
    "Úsalas como inspiración para la solución, sin copiarlas.",
  ].join("\n");

export const attachDesignReferences = async (
  annotation: AgentationAnnotation,
  references: Array<DesignReference>,
) => {
  if (!references.length || annotation.attributes?.[DESIGN_REFERENCES_ATTRIBUTE]) return false;
  await updateAnnotationAttributes(annotation, { [DESIGN_REFERENCES_ATTRIBUTE]: formatReferences(references) });
  return true;
};
