import {
  AGENTATION_AGENT_ALIVE_MS,
  AGENTATION_AGENT_OPEN_MS,
  AGENTATION_ENDPOINT,
} from "~web/constants";

export interface AgentationAnnotation {
  id: string;
  url?: string;
  comment?: string;
  element?: string;
  elementPath?: string;
  status?: string;
  createdAt?: string;
  timestamp?: number;
  updatedAt?: string;
  attributes?: Record<string, string>;
}

export interface ClaudeAgent {
  name: string;
  isAlive: boolean;
  isOpen: boolean;
}

interface AgentationSession {
  id: string;
  url: string;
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

export const fetchPageAnnotations = async (): Promise<Array<AgentationAnnotation>> => {
  const sessions = await fetchJson<Array<AgentationSession>>("/sessions");
  const pageSessions = sessions.filter((session) => isCurrentPage(session.url));
  const sessionDetails = await Promise.all(
    pageSessions.map((session) => fetchJson<AgentationSession>(`/sessions/${session.id}`)),
  );
  return sessionDetails
    .flatMap((session) => session.annotations ?? [])
    .filter((annotation) => Boolean(annotation.id));
};

export const updateAnnotationAttributes = async (
  annotation: AgentationAnnotation,
  attributes: Record<string, string | undefined>,
) => {
  const freshAnnotation = await fetchJson<AgentationAnnotation>(`/annotations/${annotation.id}`);
  const mergedAttributes = Object.fromEntries(
    Object.entries({ ...freshAnnotation.attributes, ...attributes }).filter(([, value]) => value !== undefined),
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
    .filter((agent) => Boolean(agent.name) && agent.hasPresence)
    .map(({ name, isAlive, isOpen }) => ({ name, isAlive, isOpen }))
    .sort(
      (first, second) =>
        Number(second.isAlive) - Number(first.isAlive) ||
        Number(second.isOpen) - Number(first.isOpen) ||
        first.name.localeCompare(second.name),
    );
};

export const sendAnnotationsToAgent = (annotations: Array<AgentationAnnotation>, agentName: string) =>
  Promise.all(
    annotations.map((annotation) =>
      updateAnnotationAttributes(annotation, {
        destino: agentName,
        enviadoEn: new Date().toISOString(),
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
  return fetchJson<AgentationAnnotation>(`/sessions/${pageSession.id}/annotations`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...newAnnotation, x: 0, y: 0, timestamp: Date.now() }),
  });
};
