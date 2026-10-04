import { signal } from "@preact/signals";
import {
  AGENTATION_ENDPOINT,
  DISMISSED_MOCKUPS_MAX,
  DISMISSED_MOCKUPS_STORAGE_KEY,
  MOCKUP_READY_VISIBLE_MS,
  RECENT_MOCKUPS_MAX_SESSIONS,
  RECENT_MOCKUPS_POLL_MS,
  TRACKED_MOCKUPS_MAX,
  TRACKED_MOCKUPS_STORAGE_KEY,
} from "~web/constants";
import { type AgentationAnnotation, isCompletedAnnotation } from "./agentation-server";
import { readUpdatedTime } from "./agentation-work-state";
import { readLocalStorage, saveLocalStorage } from "./helpers";
import { recordRequestState } from "./lens-kits";
import { wasPassedToCode } from "./request-mockup";

interface AgentationSessionSummary {
  id: string;
  url: string;
  createdAt?: string;
  updatedAt?: string | null;
}

interface AgentationSessionDetail {
  annotations?: Array<AgentationAnnotation>;
}

export const signalRecentMockups = /* @__PURE__ */ signal<Array<AgentationAnnotation>>([]);

export const signalDismissedMockups = /* @__PURE__ */ signal<Array<string>>(
  readLocalStorage<Array<string>>(DISMISSED_MOCKUPS_STORAGE_KEY) ?? [],
);

export const dismissMockup = (annotationId: string) => {
  const dismissedIds = [...signalDismissedMockups.peek(), annotationId].slice(
    -DISMISSED_MOCKUPS_MAX,
  );
  signalDismissedMockups.value = dismissedIds;
  saveLocalStorage(DISMISSED_MOCKUPS_STORAGE_KEY, dismissedIds);
  if (!wasPassedToCode(annotationId)) void recordRequestState(annotationId, "oculto");
};

const fetchJson = async <Result>(path: string): Promise<Result> => {
  const response = await fetch(`${AGENTATION_ENDPOINT}${path}`);
  if (!response.ok) throw new Error(`Agentation ${response.status}`);
  return response.json();
};

const isSameOrigin = (url: string | undefined) => {
  try {
    return new URL(url ?? "").origin === window.location.origin;
  } catch {
    return false;
  }
};

const isReadyMockup = (annotation: AgentationAnnotation) =>
  isCompletedAnnotation(annotation) &&
  Boolean(annotation.attributes?.enlaceMockup) &&
  isSameOrigin(annotation.url) &&
  Date.now() - readUpdatedTime(annotation) < MOCKUP_READY_VISIBLE_MS;

const readSessionTime = (session: AgentationSessionSummary) =>
  Date.parse(session.updatedAt ?? session.createdAt ?? "") || 0;

// Agentation opens a session per page load, so a mockup's session soon falls out of the recent ones (opening the
// mockup and coming back is enough). The ready mockups already seen are remembered and fetched by id until the
// user hides them or sends them to code, which is when the card is meant to go away.
const readTrackedMockupIds = () =>
  readLocalStorage<Array<string>>(TRACKED_MOCKUPS_STORAGE_KEY) ?? [];

// A mockup can finish while the user is on another route of the SPA, so look across every session of this app.
const fetchRecentMockups = async () => {
  const sessions = await fetchJson<Array<AgentationSessionSummary>>("/sessions");
  const appSessions = sessions
    .filter((session) => isSameOrigin(session.url))
    .sort((first, second) => readSessionTime(second) - readSessionTime(first))
    .slice(0, RECENT_MOCKUPS_MAX_SESSIONS);
  const sessionDetails = await Promise.all(
    appSessions.map((session) =>
      fetchJson<AgentationSessionDetail>(`/sessions/${session.id}`).catch(() => ({
        annotations: [],
      })),
    ),
  );
  const recentMockups = sessionDetails.flatMap((sessionDetail) =>
    (sessionDetail.annotations ?? []).filter(isReadyMockup),
  );
  const recentIds = new Set(recentMockups.map((annotation) => annotation.id));
  const trackedMockups = await Promise.all(
    readTrackedMockupIds()
      .filter((annotationId) => !recentIds.has(annotationId))
      .map((annotationId) =>
        fetchJson<AgentationAnnotation>(`/annotations/${annotationId}`).catch(() => null),
      ),
  );
  const readyMockups = [
    ...recentMockups,
    ...trackedMockups.filter((annotation): annotation is AgentationAnnotation =>
      Boolean(annotation && isReadyMockup(annotation)),
    ),
  ];
  saveLocalStorage(
    TRACKED_MOCKUPS_STORAGE_KEY,
    readyMockups.map((annotation) => annotation.id).slice(0, TRACKED_MOCKUPS_MAX),
  );
  return readyMockups;
};

export const startRecentMockupsPolling = () => {
  let isDisposed = false;
  const poll = () =>
    fetchRecentMockups().then(
      (recentMockups) => {
        if (!isDisposed) signalRecentMockups.value = recentMockups;
      },
      () => {},
    );
  void poll();
  const intervalId = window.setInterval(poll, RECENT_MOCKUPS_POLL_MS);
  return () => {
    isDisposed = true;
    window.clearInterval(intervalId);
  };
};
