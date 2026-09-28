import { consumeArmedMockup, readDetailLevel } from "./agentation-bridge";
import type { AgentationAnnotation } from "./agentation-server";
import {
  attachElementCapture,
  attachPageEdits,
  BEFORE_CAPTURE_ATTRIBUTE,
  enrichWithMegaContext,
} from "./enrich-annotation";
import { markAnnotationAsMockup } from "./mark-annotation-mockup";

// Each step re-reads and merges the attributes, so running them one after another keeps them from overwriting each other.
export const enrichNewAnnotation = async (annotation: AgentationAnnotation) => {
  const mockupMode = consumeArmedMockup(annotation);
  const ignoreFailure = () => false;
  if (mockupMode) await markAnnotationAsMockup(annotation, mockupMode).catch(ignoreFailure);
  await attachPageEdits(annotation).catch(ignoreFailure);
  if (readDetailLevel() === "Mega") await enrichWithMegaContext(annotation).catch(ignoreFailure);
  await attachElementCapture(annotation, BEFORE_CAPTURE_ATTRIBUTE).catch(ignoreFailure);
};
