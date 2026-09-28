import { REQUIREMENT_ASSISTANT_ENDPOINT } from "~web/constants";
import { buildLensApiUrl } from "./build-lens-api-url";
import type { AgentationAnnotation } from "./agentation-server";
import { MEGA_CONTEXT_ATTRIBUTE, PAGE_EDITS_ATTRIBUTE } from "./enrich-annotation";
import { formatAnnotationDetail } from "./format-annotation-detail";
import type { RequirementMode } from "./requirement-modes";

export interface RequirementReview {
  changeKind: string;
  clarityScore: number;
  gaps: Array<string>;
}

export interface ImprovedRequirement {
  improvedComment: string | null;
  review: RequirementReview | null;
  errors: Array<string>;
}

export const requestImprovedRequirement = async (
  annotation: AgentationAnnotation,
  mode: RequirementMode,
): Promise<ImprovedRequirement> => {
  const response = await fetch(buildLensApiUrl(REQUIREMENT_ASSISTANT_ENDPOINT), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      mode,
      comment: annotation.comment ?? "",
      detail: formatAnnotationDetail(annotation),
      element: annotation.element,
      elementPath: annotation.elementPath,
      componentContext: annotation.attributes?.[MEGA_CONTEXT_ATTRIBUTE],
      pageEdits: annotation.attributes?.[PAGE_EDITS_ATTRIBUTE],
    }),
  });
  if (!response.ok) throw new Error(`Asistente ${response.status}`);
  return response.json();
};
