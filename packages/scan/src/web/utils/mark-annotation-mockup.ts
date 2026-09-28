import { type AgentationAnnotation, updateAnnotationAttributes } from "./agentation-server";
import { buildMegaContext } from "./build-mega-context";
import { MEGA_CONTEXT_ATTRIBUTE } from "./enrich-annotation";
import { buildStandaloneHtml } from "./export-element-html";
import { findAnnotatedElement } from "./find-annotated-element";
import {
  MOCKUP_HTML_ATTRIBUTE,
  MOCKUP_MODE_ATTRIBUTE,
  MOCKUP_TOKENS_ATTRIBUTE,
  MOCKUP_TYPE,
  MOCKUP_TYPE_ATTRIBUTE,
  type MockupMode,
} from "./mockup-modes";
import { readDesignTokens } from "./read-design-tokens";

export const markAnnotationAsMockup = async (
  annotation: AgentationAnnotation,
  mode: MockupMode,
) => {
  const annotatedElement = findAnnotatedElement(annotation);
  await updateAnnotationAttributes(annotation, {
    [MOCKUP_TYPE_ATTRIBUTE]: MOCKUP_TYPE,
    [MOCKUP_MODE_ATTRIBUTE]: mode,
    ...(annotatedElement && {
      [MOCKUP_TOKENS_ATTRIBUTE]: readDesignTokens(annotatedElement),
      [MOCKUP_HTML_ATTRIBUTE]: buildStandaloneHtml(annotatedElement),
      [MEGA_CONTEXT_ATTRIBUTE]: buildMegaContext(annotatedElement),
    }),
  });
};
