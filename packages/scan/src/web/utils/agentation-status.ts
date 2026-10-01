import { computed, signal } from "@preact/signals";
import { AGENTATION_STATUS_POLL_MS } from "~web/constants";
import { signalIsAgentationMenuOpen, signalWidgetViews } from "~web/state";
import { type AgentationAnnotation, fetchPageAnnotations } from "./agentation-server";
import { getWorkState, isRecentlyCompleted, readUpdatedTime } from "./agentation-work-state";
import { readPendingQuestion } from "./read-pending-question";

export interface AgentationStatusSummary {
  kind: "working" | "waiting" | "queued" | "done";
  annotationId?: string;
  agentName?: string;
  comment: string;
  queuedCount: number;
}

// True when the last poll could not reach the Agentation server.
export const signalIsAgentationUnreachable = /* @__PURE__ */ signal(false);

export const signalAgentationStatusAnnotations = /* @__PURE__ */ signal<
  Array<AgentationAnnotation>
>([]);

export const signalAgentationStatus = /* @__PURE__ */ computed<AgentationStatusSummary | null>(
  () => {
    const annotations = signalAgentationStatusAnnotations.value;
    const workStates = annotations.map((annotation) => ({
      annotation,
      workState: getWorkState(annotation, annotations),
    }));
    const queuedCount = workStates.filter(({ workState }) => workState?.kind === "queued").length;
    const working = workStates.find(({ workState }) => workState?.kind === "working");
    if (working) {
      return {
        kind: readPendingQuestion(working.annotation) ? "waiting" : "working",
        annotationId: working.annotation.id,
        agentName: working.annotation.attributes?.tomadoPor,
        comment: working.annotation.comment ?? "",
        queuedCount,
      };
    }
    const latestDone = annotations
      .filter((annotation) => annotation.status === "resolved" && isRecentlyCompleted(annotation))
      .sort((first, second) => readUpdatedTime(second) - readUpdatedTime(first))[0];
    if (latestDone) {
      return {
        kind: "done",
        annotationId: latestDone.id,
        agentName: latestDone.attributes?.tomadoPor,
        comment: latestDone.comment ?? "",
        queuedCount,
      };
    }
    if (queuedCount > 0) return { kind: "queued", comment: "", queuedCount };
    return null;
  },
);

export const signalIsAgentationMiniStatusVisible = /* @__PURE__ */ computed(
  () => signalAgentationStatus.value !== null && signalWidgetViews.value.view === "none",
);

// While the menu is open it polls on its own and feeds signalAgentationStatusAnnotations.
export const startAgentationStatusPolling = () => {
  let isDisposed = false;
  const pollStatus = async () => {
    if (signalIsAgentationMenuOpen.peek()) return;
    try {
      const annotations = await fetchPageAnnotations();
      if (isDisposed) return;
      signalAgentationStatusAnnotations.value = annotations;
      signalIsAgentationUnreachable.value = false;
    } catch {
      if (isDisposed) return;
      signalAgentationStatusAnnotations.value = [];
      signalIsAgentationUnreachable.value = true;
    }
  };
  void pollStatus();
  const pollIntervalId = window.setInterval(pollStatus, AGENTATION_STATUS_POLL_MS);
  return () => {
    isDisposed = true;
    window.clearInterval(pollIntervalId);
  };
};
