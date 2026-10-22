const AGENTATION_ENDPOINT = process.env.AGENTATION_ENDPOINT ?? "http://localhost:4747";
const AGENT_URL_PREFIX = "claude-agent://";
const PRESENCE_COMMENT = "__presence__";
const AGENT_ALIVE_MS = 90_000;

interface AgentationAnnotation {
  id: string;
  sessionId?: string;
  status?: string;
  comment?: string;
  createdAt?: string;
  updatedAt?: string;
}

interface AgentationSession {
  id: string;
  url: string;
  annotations?: Array<AgentationAnnotation>;
}

export interface ClaudeAgent {
  name: string;
  isAlive: boolean;
}

const fetchJson = async <T>(path: string, init?: RequestInit): Promise<T> => {
  const response = await fetch(`${AGENTATION_ENDPOINT}${path}`, init);
  if (!response.ok) throw new Error(`Agentation ${response.status}`);
  return response.json() as Promise<T>;
};

const postJson = <T>(path: string, body: unknown) =>
  fetchJson<T>(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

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
      return {
        name: agentSession.url.slice(AGENT_URL_PREFIX.length),
        isAlive: presence ? Date.now() - readLastSeen(presence) < AGENT_ALIVE_MS : false,
        hasPresence: Boolean(presence),
      };
    })
    .filter((agent) => Boolean(agent.name) && agent.hasPresence)
    .map(({ name, isAlive }) => ({ name, isAlive }))
    .sort((first, second) => Number(second.isAlive) - Number(first.isAlive) || first.name.localeCompare(second.name))
    .filter((agent, agentIndex, sortedAgents) => sortedAgents.findIndex((other) => other.name === agent.name) === agentIndex);
};

export interface MobileAnnotation {
  pageUrl: string;
  comment: string;
  element: string;
  elementPath: string;
  reactComponents: string;
  attributes: Record<string, string>;
}

export const createMobileAnnotation = async (annotation: MobileAnnotation) => {
  const sessions = await fetchJson<Array<AgentationSession>>("/sessions");
  const pageSession =
    sessions.find((session) => session.url === annotation.pageUrl) ??
    (await postJson<AgentationSession>("/sessions", { url: annotation.pageUrl }));
  const created = await postJson<AgentationAnnotation>(`/sessions/${pageSession.id}/annotations`, {
    comment: annotation.comment,
    element: annotation.element,
    elementPath: annotation.elementPath,
    reactComponents: annotation.reactComponents,
    attributes: annotation.attributes,
    x: 0,
    y: 0,
    timestamp: Date.now(),
  });
  return { id: created.id, sessionId: pageSession.id };
};

export interface AnnotationReference {
  id: string;
  sessionId: string;
}

export const fetchAnnotationStatuses = async (references: Array<AnnotationReference>) => {
  const sessionIds = [...new Set(references.map((reference) => reference.sessionId))];
  const sessions = await Promise.all(sessionIds.map((sessionId) => fetchJson<AgentationSession>(`/sessions/${sessionId}`).catch(() => null)));
  const statuses: Record<string, string> = {};
  for (const session of sessions) {
    for (const annotation of session?.annotations ?? []) statuses[annotation.id] = annotation.status ?? "pending";
  }
  return Object.fromEntries(references.map((reference) => [reference.id, statuses[reference.id] ?? "pending"]));
};
