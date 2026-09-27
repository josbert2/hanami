import type { AgentationAnnotation } from "./agentation-server";

export const findAnnotatedElement = (annotation: AgentationAnnotation) => {
  if (!annotation.elementPath) return null;
  try {
    return document.querySelector(annotation.elementPath);
  } catch {
    return null;
  }
};
