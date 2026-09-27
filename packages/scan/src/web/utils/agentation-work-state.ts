import { AGENTATION_RECENTLY_DONE_MS } from "~web/constants";
import { type AgentationAnnotation, isCompletedAnnotation } from "./agentation-server";

export interface WorkState {
  kind: "working" | "queued";
  queuePosition: number;
}

export const readUpdatedTime = (annotation: AgentationAnnotation) =>
  Date.parse(annotation.updatedAt ?? "") || 0;

export const isRecentlyCompleted = (annotation: AgentationAnnotation) =>
  isCompletedAnnotation(annotation) &&
  Date.now() - readUpdatedTime(annotation) < AGENTATION_RECENTLY_DONE_MS;

const readCreatedTime = (annotation: AgentationAnnotation) =>
  annotation.timestamp ?? (Date.parse(annotation.createdAt ?? "") || 0);

const isExplicitlyWorking = (annotation: AgentationAnnotation) =>
  annotation.attributes?.estado === "trabajando";

// A session works one annotation at a time: the one it marked "trabajando" (or its oldest claim) runs, the rest queue.
export const getWorkState = (
  annotation: AgentationAnnotation,
  annotations: Array<AgentationAnnotation>,
): WorkState | null => {
  if (isCompletedAnnotation(annotation)) return null;
  const claimedBy = annotation.attributes?.tomadoPor;
  if (!claimedBy)
    return annotation.status === "acknowledged" ? { kind: "working", queuePosition: 0 } : null;
  const sessionClaims = annotations
    .filter(
      (candidate) =>
        !isCompletedAnnotation(candidate) && candidate.attributes?.tomadoPor === claimedBy,
    )
    .sort((first, second) => readCreatedTime(first) - readCreatedTime(second));
  const workingClaims = sessionClaims.some(isExplicitlyWorking)
    ? sessionClaims.filter(isExplicitlyWorking)
    : sessionClaims.slice(0, 1);
  if (workingClaims.includes(annotation)) return { kind: "working", queuePosition: 0 };
  const queuedClaims = sessionClaims.filter((candidate) => !workingClaims.includes(candidate));
  return { kind: "queued", queuePosition: queuedClaims.indexOf(annotation) + 1 };
};
