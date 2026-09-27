import { type AgentationAnnotation, updateAnnotationAttributes } from "./agentation-server";
import { buildMegaContext } from "./build-mega-context";

export const MEGA_CONTEXT_ATTRIBUTE = "react-scan";

const findAnnotatedElement = (annotation: AgentationAnnotation) => {
  if (!annotation.elementPath) return null;
  try {
    return document.querySelector(annotation.elementPath);
  } catch {
    return null;
  }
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
