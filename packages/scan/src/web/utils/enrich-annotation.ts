import { type AgentationAnnotation, updateAnnotationAttributes } from "./agentation-server";
import { buildMegaContext } from "./build-mega-context";
import { captureElement } from "./capture-element";
import { findAnnotatedElement } from "./find-annotated-element";
import { formatEditsAsChangeList } from "./format-style-edits";
import { getStyleEditsWithin } from "./style-edits";

export const MEGA_CONTEXT_ATTRIBUTE = "react-scan";
export const BEFORE_CAPTURE_ATTRIBUTE = "capturaAntes";
export const AFTER_CAPTURE_ATTRIBUTE = "capturaDespues";
export const RESOLUTION_SUMMARY_ATTRIBUTE = "resumen";
export const RESOLUTION_DIFF_ATTRIBUTE = "cambios";
export const PAGE_EDITS_ATTRIBUTE = "cambiosEnPagina";
export const ORIGIN_ATTRIBUTE = "origen";
export const ORIGINAL_COMMENT_ATTRIBUTE = "comentarioOriginal";
export const EDITOR_ORIGIN = "editor";

export const attachPageEdits = async (annotation: AgentationAnnotation) => {
  if (annotation.attributes?.[PAGE_EDITS_ATTRIBUTE]) return false;
  const annotatedElement = findAnnotatedElement(annotation);
  if (!annotatedElement) return false;
  const styleEdits = getStyleEditsWithin(annotatedElement);
  if (!styleEdits.length) return false;
  await updateAnnotationAttributes(annotation, { [PAGE_EDITS_ATTRIBUTE]: formatEditsAsChangeList(styleEdits) });
  return true;
};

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
