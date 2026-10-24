import { signal } from "@preact/signals";
import { AGENTATION_ENDPOINT } from "~web/constants";
import { type AgentationAnnotation, deleteAnnotation, updateAnnotationStatus } from "./agentation-server";

// Deleting from the history is instant and undoable: rows hide right away and the DELETE reaches Agentation
// only when the undo notice runs out, so "Deshacer" just shows them again.
export const DELETE_UNDO_WINDOW_MS = 6000;

export interface PendingDeletion {
  annotations: Array<AgentationAnnotation>;
  startedAt: number;
}

export const signalPendingDeletion = signal<PendingDeletion | null>(null);
export const signalFailedDeletion = signal<Array<AgentationAnnotation> | null>(null);
export const signalHiddenAnnotationIds = signal<ReadonlySet<string>>(new Set());

let commitTimeoutId: number | undefined;

const setHidden = (annotationIds: Array<string>, isHidden: boolean) => {
  const nextHiddenIds = new Set(signalHiddenAnnotationIds.value);
  for (const annotationId of annotationIds) {
    if (isHidden) nextHiddenIds.add(annotationId);
    else nextHiddenIds.delete(annotationId);
  }
  signalHiddenAnnotationIds.value = nextHiddenIds;
};

// An annotation that is already gone counts as deleted.
const isAlreadyGone = (error: unknown) => error instanceof Error && error.message.endsWith(" 404");

// Agentation guarda los marcadores en el navegador y solo los quita cuando el servidor le avisa que la anotación
// quedó resuelta o descartada (evento annotation.updated); un DELETE a secas deja el número pegado en la página y,
// al reconectar, hasta lo vuelve a subir. Por eso primero se descarta (quita el marcador) y después se borra.
const MARKER_REMOVAL_WAIT_MS = 400;
const dismissThenDelete = async (annotation: AgentationAnnotation) => {
  await updateAnnotationStatus(annotation, "dismissed").catch(() => null);
  await new Promise((resolve) => window.setTimeout(resolve, MARKER_REMOVAL_WAIT_MS));
  return deleteAnnotation(annotation);
};

const commitDeletion = async (annotations: Array<AgentationAnnotation>) => {
  const results = await Promise.allSettled(annotations.map(dismissThenDelete));
  const failedAnnotations = annotations.filter((_, index) => {
    const result = results[index];
    return result.status === "rejected" && !isAlreadyGone(result.reason);
  });
  if (!failedAnnotations.length) return;
  setHidden(
    failedAnnotations.map((annotation) => annotation.id),
    false,
  );
  signalFailedDeletion.value = [...(signalFailedDeletion.value ?? []), ...failedAnnotations];
};

const flushPendingDeletion = () => {
  const pendingDeletion = signalPendingDeletion.value;
  window.clearTimeout(commitTimeoutId);
  signalPendingDeletion.value = null;
  if (pendingDeletion) void commitDeletion(pendingDeletion.annotations);
};

export const scheduleDeletion = (annotations: Array<AgentationAnnotation>) => {
  if (!annotations.length) return;
  window.clearTimeout(commitTimeoutId);
  signalFailedDeletion.value = null;
  setHidden(
    annotations.map((annotation) => annotation.id),
    true,
  );
  // A second delete inside the window joins the first: one notice, one "Deshacer" for everything.
  const alreadyPending = signalPendingDeletion.value?.annotations ?? [];
  signalPendingDeletion.value = {
    annotations: [
      ...alreadyPending,
      ...annotations.filter((annotation) => !alreadyPending.some(({ id }) => id === annotation.id)),
    ],
    startedAt: Date.now(),
  };
  commitTimeoutId = window.setTimeout(flushPendingDeletion, DELETE_UNDO_WINDOW_MS);
};

export const undoDeletion = () => {
  const pendingDeletion = signalPendingDeletion.value;
  window.clearTimeout(commitTimeoutId);
  signalPendingDeletion.value = null;
  if (!pendingDeletion) return;
  setHidden(
    pendingDeletion.annotations.map((annotation) => annotation.id),
    false,
  );
};

export const retryFailedDeletion = () => {
  const failedAnnotations = signalFailedDeletion.value;
  signalFailedDeletion.value = null;
  if (!failedAnnotations?.length) return;
  setHidden(
    failedAnnotations.map((annotation) => annotation.id),
    true,
  );
  void commitDeletion(failedAnnotations);
};

export const dismissFailedDeletion = () => {
  signalFailedDeletion.value = null;
};

// Leaving the page inside the undo window still deletes what the user removed.
if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => {
    const pendingDeletion = signalPendingDeletion.peek();
    if (!pendingDeletion) return;
    window.clearTimeout(commitTimeoutId);
    signalPendingDeletion.value = null;
    for (const annotation of pendingDeletion.annotations) {
      void fetch(`${AGENTATION_ENDPOINT}/annotations/${annotation.id}`, {
        method: "DELETE",
        keepalive: true,
      }).catch(() => undefined);
    }
  });
}
