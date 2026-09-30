import {
  consumeArmedMockup,
  consumeArmedReferences,
  consumeArmedTags,
  readDetailLevel,
} from "./agentation-bridge";
import { updateAnnotationAttributes } from "./agentation-server";
import { LABELS_ATTRIBUTE, PRIORITY_ATTRIBUTE } from "./annotation-priority";
import { attachDesignReferences } from "./design-references";
import type { AgentationAnnotation } from "./agentation-server";
import {
  attachElementCapture,
  attachPageEdits,
  BEFORE_CAPTURE_ATTRIBUTE,
  enrichWithMegaContext,
} from "./enrich-annotation";
import { attachIconLibrary } from "./icon-library";
import { markAnnotationAsMockup } from "./mark-annotation-mockup";

// Each step re-reads and merges the attributes, so running them one after another keeps them from overwriting each other.
export const enrichNewAnnotation = async (annotation: AgentationAnnotation) => {
  const mockupMode = consumeArmedMockup(annotation);
  const designReferences = consumeArmedReferences(annotation);
  const tags = consumeArmedTags(annotation);
  const ignoreFailure = () => false;
  if (tags) {
    await updateAnnotationAttributes(annotation, {
      [PRIORITY_ATTRIBUTE]: tags.priority,
      [LABELS_ATTRIBUTE]: tags.labels.join(", ") || undefined,
    }).catch(ignoreFailure);
  }
  if (mockupMode) await markAnnotationAsMockup(annotation, mockupMode).catch(ignoreFailure);
  await attachPageEdits(annotation).catch(ignoreFailure);
  await attachIconLibrary(annotation).catch(ignoreFailure);
  await attachDesignReferences(annotation, designReferences).catch(ignoreFailure);
  if (readDetailLevel() === "Mega") await enrichWithMegaContext(annotation).catch(ignoreFailure);
  await attachElementCapture(annotation, BEFORE_CAPTURE_ATTRIBUTE).catch(ignoreFailure);
};
