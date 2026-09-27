import { type AgentationAnnotation, updateAnnotationAttributes } from "./agentation-server";
import { buildMegaContext } from "./build-mega-context";
import { captureElement } from "./capture-element";
import { findAnnotatedElement } from "./find-annotated-element";

export const MEGA_CONTEXT_ATTRIBUTE = "react-scan";
export const BEFORE_CAPTURE_ATTRIBUTE = "capturaAntes";
export const AFTER_CAPTURE_ATTRIBUTE = "capturaDespues";
export const RESOLUTION_SUMMARY_ATTRIBUTE = "resumen";
export const RESOLUTION_DIFF_ATTRIBUTE = "cambios";

export const enrichWithMegaContext = async (annotation: AgentationAnnotation) => {
  if (annotation.attributes?.[MEGA_CONTEXT_ATTRIBUTE]) return false;
  const annotatedElement = findAnnotatedElement(annotation);
  if (!annotatedElement) return false;
  await updateAnnotationAttributes(annotation, {
    [MEGA_CONTEXT_ATTRIBUTE]: buildMegaContext(annotatedElement),
  });
  return true;
};

export const attachElementCapture = async (
  annotation: AgentationAnnotation,
  captureAttribute: typeof BEFORE_CAPTURE_ATTRIBUTE | typeof AFTER_CAPTURE_ATTRIBUTE,
) => {
  if (annotation.attributes?.[captureAttribute]) return false;
  const annotatedElement = findAnnotatedElement(annotation);
  if (!annotatedElement) return false;
  const capture = await captureElement(annotatedElement);
  if (!capture) return false;
  await updateAnnotationAttributes(annotation, { [captureAttribute]: capture });
  return true;
};
