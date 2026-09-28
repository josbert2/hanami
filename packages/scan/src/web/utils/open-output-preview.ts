import { signalOutputPreview } from "~web/state";
import { readDetailLevel } from "./agentation-bridge";
import type { AgentationAnnotation } from "./agentation-server";
import { buildMegaContext } from "./build-mega-context";
import { MEGA_CONTEXT_ATTRIBUTE } from "./enrich-annotation";
import { findAnnotatedElement } from "./find-annotated-element";

const withMegaContext = (annotation: AgentationAnnotation): AgentationAnnotation => {
  if (annotation.attributes?.[MEGA_CONTEXT_ATTRIBUTE]) return annotation;
  const annotatedElement = findAnnotatedElement(annotation);
  if (!annotatedElement) return annotation;
  return {
    ...annotation,
    attributes: {
      ...annotation.attributes,
      [MEGA_CONTEXT_ATTRIBUTE]: buildMegaContext(annotatedElement),
    },
  };
};

export const openOutputPreview = (annotation: AgentationAnnotation) => {
  signalOutputPreview.value = {
    annotation: withMegaContext(annotation),
    detailLevel: readDetailLevel(),
  };
};
