import {
  AGENTATION_AGENT_ALIVE_MS,
  AGENTATION_AGENT_OPEN_MS,
  AGENTATION_ENDPOINT,
  AGENTATION_RECENT_PAGE_SESSIONS,
} from "~web/constants";
import { recordLensHistory, titleFromText } from "./lens-history";

export interface AgentationBoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface AgentationThreadMessage {
  id: string;
  role: string;
  content: string;
  timestamp: number;
}

export interface AgentationAnnotation {
  id: string;
  url?: string;
  comment?: string;
  element?: string;
  elementPath?: string;
  fullPath?: string;
  cssClasses?: string | null;
  boundingBox?: AgentationBoundingBox | null;
  x?: number;
  y?: number;
  selectedText?: string | null;
  nearbyText?: string | null;
  nearbyElements?: string | null;
  computedStyles?: string | null;
  accessibility?: string | null;
  reactComponents?: string | null;
  sourceFile?: string | null;
  isMultiSelect?: boolean;
  status?: string;
  createdAt?: string;
  timestamp?: number;
  updatedAt?: string;
  attributes?: Record<string, string>;
  thread?: Array<AgentationThreadMessage>;
}

export interface ClaudeAgent {
  name: string;
  isAlive: boolean;
  isOpen: boolean;
}

interface AgentationSession {
  id: string;
  url: string;
  createdAt?: string;
  annotations?: Array<AgentationAnnotation>;
}

const AGENT_URL_PREFIX = "claude-agent://";
const PRESENCE_COMMENT = "__presence__";
export const ANY_AGENT = "*";

const COMPLETED_STATUSES = new Set(["resolved", "dismissed"]);

export const isCompletedAnnotation = (annotation: AgentationAnnotation) =>
  COMPLETED_STATUSES.has(annotation.status ?? "");

const isCurrentPage = (url: string) => {
  try {
    const sessionUrl = new URL(url);
    return (
      sessionUrl.origin === window.location.origin &&
      sessionUrl.pathname === window.location.pathname
    );
  } catch {
    return false;
  }
};

const fetchJson = async <T>(path: string, init?: RequestInit): Promise<T> => {
  const response = await fetch(`${AGENTATION_ENDPOINT}${path}`, init);
  if (!response.ok) throw new Error(`Agentation ${response.status}`);
  return response.json();
};

interface PendingAnnotationsResponse {
  annotations?: Array<AgentationAnnotation>;
}

// In single-page apps Agentation keeps the session of the first URL, so annotations made after navigating are matched by their own URL.
const trackedAnnotationIds = new Set<string>();

export const fetchPageAnnotations = async (): Promise<Array<AgentationAnnotation>> => {
  const [sessions, pendingResponse] = await Promise.all([
    fetchJson<Array<AgentationSession>>("/sessions"),
    fetchJson<PendingAnnotationsResponse>("/pending"),
  ]);
  // Agentation opens a session on every page load, so only the latest ones can hold what matters now;
  // older pending annotations still arrive through /pending.
  const pageSessions = sessions
    .filter((session) => isCurrentPage(session.url))
    .sort(
      (first, second) =>
        (Date.parse(second.createdAt ?? "") || 0) - (Date.parse(first.createdAt ?? "") || 0),
    )
    .slice(0, AGENTATION_RECENT_PAGE_SESSIONS);
  const sessionDetails = await Promise.all(
    pageSessions.map((session) => fetchJson<AgentationSession>(`/sessions/${session.id}`)),
  );
  const annotationsById = new Map<string, AgentationAnnotation>();
  for (const annotation of sessionDetails.flatMap((session) => session.annotations ?? [])) {
    if (annotation.id) annotationsById.set(annotation.id, annotation);
  }
  for (const annotation of pendingResponse.annotations ?? []) {
    if (annotation.id && annotation.url && isCurrentPage(annotation.url)) {
      annotationsById.set(annotation.id, annotation);
      trackedAnnotationIds.add(annotation.id);
    }
  }
  const missingTrackedIds = Array.from(trackedAnnotationIds).filter(
    (annotationId) => !annotationsById.has(annotationId),
  );
  const trackedAnnotations = await Promise.all(
    missingTrackedIds.map((annotationId) =>
      fetchJson<AgentationAnnotation>(`/annotations/${annotationId}`).catch(() => {
        trackedAnnotationIds.delete(annotationId);
        return null;
      }),
    ),
  );
  for (const annotation of trackedAnnotations) {
    if (annotation?.url && isCurrentPage(annotation.url))
      annotationsById.set(annotation.id, annotation);
  }
  return Array.from(annotationsById.values());
};

export const updateAnnotationAttributes = async (
  annotation: AgentationAnnotation,
  attributes: Record<string, string | undefined>,
) => {
  const freshAnnotation = await fetchJson<AgentationAnnotation>(`/annotations/${annotation.id}`);
  const mergedAttributes = Object.fromEntries(
    Object.entries({ ...freshAnnotation.attributes, ...attributes }).filter(
      ([, value]) => value !== undefined,
    ),
  );
  return fetchJson(`/annotations/${annotation.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ attributes: mergedAttributes }),
  });
};

const readLastSeen = (annotation: AgentationAnnotation) =>
  Date.parse(annotation.updatedAt ?? annotation.createdAt ?? "") || 0;

export const fetchClaudeAgents = async (): Promise<Array<ClaudeAgent>> => {
  const sessions = await fetchJson<Array<AgentationSession>>("/sessions");
  const agentSessions = sessions.filter((session) => session.url.startsWith(AGENT_URL_PREFIX));
  const agentDetails = await Promise.all(
    agentSessions.map((session) => fetchJson<AgentationSession>(`/sessions/${session.id}`)),
  );
  return agentDetails
    .map((agentSession) => {
      const presence = (agentSession.annotations ?? []).find(
        (annotation) => annotation.comment === PRESENCE_COMMENT,
      );
      const lastSeenAgoMs = presence
        ? Date.now() - readLastSeen(presence)
        : Number.POSITIVE_INFINITY;
      return {
        name: agentSession.url.slice(AGENT_URL_PREFIX.length),
        hasPresence: Boolean(presence),
        isAlive: lastSeenAgoMs < AGENTATION_AGENT_ALIVE_MS,
        isOpen: lastSeenAgoMs < AGENTATION_AGENT_OPEN_MS,
      };
    })
    // Agentation can't delete sessions, so destinations silent for over 12 h (old tests, closed terminals) drop out.
    .filter((agent) => Boolean(agent.name) && agent.hasPresence && agent.isOpen)
    .map(({ name, isAlive, isOpen }) => ({ name, isAlive, isOpen }))
    .sort(
      (first, second) =>
        Number(second.isAlive) - Number(first.isAlive) ||
        Number(second.isOpen) - Number(first.isOpen) ||
        first.name.localeCompare(second.name),
    );
};

export type DeliveryMode = "ahora" | "cola";

export const DELIVERY_MODE_ATTRIBUTE = "modoEnvio";

export const sendAnnotationsToAgent = (
  annotations: Array<AgentationAnnotation>,
  agentName: string,
  deliveryMode: DeliveryMode = "ahora",
  extraAttributes: Record<string, string> = {},
) =>
  Promise.all(
    annotations.map((annotation) =>
      updateAnnotationAttributes(annotation, {
        ...extraAttributes,
        destino: agentName,
        enviadoEn: new Date().toISOString(),
        [DELIVERY_MODE_ATTRIBUTE]: deliveryMode,
        tomadoPor: undefined,
      }),
    ),
  );

export const updateAnnotationStatus = (annotation: AgentationAnnotation, status: string) =>
  fetchJson(`/annotations/${annotation.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });

export const updateAnnotationComment = (annotation: AgentationAnnotation, comment: string) =>
  fetchJson(`/annotations/${annotation.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ comment }),
  });

export const THREAD_REPLY_ATTRIBUTE = "respuestaEnHilo";
const LOCAL_GENERATOR_NAMES = new Set(["claude -p", "__claude-p__"]);

const readReplyDestination = (annotation: AgentationAnnotation) => {
  const claimedBy = annotation.attributes?.tomadoPor;
  if (claimedBy && !LOCAL_GENERATOR_NAMES.has(claimedBy)) return claimedBy;
  const destination = annotation.attributes?.destino;
  if (destination && !LOCAL_GENERATOR_NAMES.has(destination)) return destination;
  return ANY_AGENT;
};

// A reply goes back to the session that worked on the annotation, reopening it if it was already done.
export const QUESTION_OPTIONS_ATTRIBUTE = "opcionesPregunta";

// Options the agent attached to its last question; they only apply while that question is still unanswered.
export const readQuestionOptions = (annotation: AgentationAnnotation): Array<string> => {
  if (annotation.thread?.at(-1)?.role !== "agent") return [];
  try {
    const options: unknown = JSON.parse(
      annotation.attributes?.[QUESTION_OPTIONS_ATTRIBUTE] || "[]",
    );
    return Array.isArray(options)
      ? options.filter((option): option is string => typeof option === "string")
      : [];
  } catch {
    return [];
  }
};

export const replyInThread = async (annotation: AgentationAnnotation, content: string) => {
  await fetchJson(`/annotations/${annotation.id}/thread`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ role: "human", content }),
  });
  const sentAt = new Date().toISOString();
  await updateAnnotationAttributes(annotation, {
    destino: readReplyDestination(annotation),
    tomadoPor: undefined,
    estado: undefined,
    enviadoEn: sentAt,
    [DELIVERY_MODE_ATTRIBUTE]: "ahora",
    [THREAD_REPLY_ATTRIBUTE]: sentAt,
    [QUESTION_OPTIONS_ATTRIBUTE]: undefined,
  });
  if (isCompletedAnnotation(annotation)) await updateAnnotationStatus(annotation, "pending");
};

// A request a session took and then went quiet on: take it back from that session and close it.
export const releaseStuckAnnotation = async (annotation: AgentationAnnotation) => {
  await updateAnnotationAttributes(annotation, {
    tomadoPor: undefined,
    estado: undefined,
    actividad: undefined,
    actividadEn: undefined,
  });
  await updateAnnotationStatus(annotation, "dismissed");
};

export const deleteAnnotation = (annotation: AgentationAnnotation) =>
  fetchJson(`/annotations/${annotation.id}`, { method: "DELETE" });

const findOrCreatePageSession = async () => {
  const sessions = await fetchJson<Array<AgentationSession>>("/sessions");
  return (
    sessions.find((session) => isCurrentPage(session.url)) ??
    (await fetchJson<AgentationSession>("/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: window.location.href }),
    }))
  );
};

export interface NewAnnotation {
  comment: string;
  element: string;
  elementPath: string;
  attributes: Record<string, string>;
}

export const createAnnotation = async (newAnnotation: NewAnnotation) => {
  const pageSession = await findOrCreatePageSession();
  const annotation = await fetchJson<AgentationAnnotation>(`/sessions/${pageSession.id}/annotations`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...newAnnotation, x: 0, y: 0, timestamp: Date.now() }),
  });
  const destination = newAnnotation.attributes.destino;
  recordLensHistory({
    kind: "enviado",
    title: titleFromText(newAnnotation.comment),
    text: newAnnotation.comment,
    meta: destination ? `A ${destination === ANY_AGENT ? "cualquier sesión" : destination}` : "A Agentation",
  });
  return annotation;
};
