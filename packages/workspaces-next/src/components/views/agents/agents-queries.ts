import { queryOptions } from "@tanstack/react-query";
import { queryClient } from "@/query-client";
import { agentsRequest } from "./agents-api";
import {
  AGENT_LIST_STALE_MS,
  MENTOR_POLL_MS,
  USAGE_MAX_RETRIES,
  USAGE_RETRY_MS,
} from "./agents-constants";
import type {
  Agent,
  AgentChanges,
  AgentComment,
  AgentSkill,
  AgentsUsage,
  AgentSuggestion,
  AgentVersion,
  MentorState,
} from "./agents-types";
import { announceMentor } from "./mentor/announce-mentor";

export const AGENTS_KEY = ["agents"] as const;
export const SUGGESTIONS_KEY = ["agent-suggestions"] as const;
export const COMMENTS_KEY = ["agent-comments"] as const;
export const MENTOR_KEY = ["mentor"] as const;
export const USAGE_KEY = ["agent-usage"] as const;
export const SKILLS_KEY = ["agent-skills"] as const;
export const versionsKey = (agentId: string) => ["agent-versions", agentId] as const;

export const agentLibraryQuery = queryOptions({
  queryKey: AGENTS_KEY,
  queryFn: ({ signal }) => agentsRequest<Agent[]>("/agents", { signal }),
  staleTime: AGENT_LIST_STALE_MS,
});

export const suggestionsQuery = queryOptions({
  queryKey: SUGGESTIONS_KEY,
  queryFn: ({ signal }) => agentsRequest<AgentSuggestion[]>("/agent-suggestions", { signal }),
});

export const commentsQuery = queryOptions({
  queryKey: COMMENTS_KEY,
  queryFn: ({ signal }) => agentsRequest<AgentComment[]>("/agent-comments", { signal }),
});

// Every read of the Mentor compares with the last one: the moment it stops running, it reports and the pages refresh.
export const receiveMentor = (next: MentorState) => {
  const previous = queryClient.getQueryData<MentorState>(MENTOR_KEY);
  queryClient.setQueryData(MENTOR_KEY, next);
  if (previous?.running && !next.running) {
    announceMentor(next.lastReport);
    void refreshAgentData();
  }
  return next;
};

export const mentorQuery = queryOptions({
  queryKey: MENTOR_KEY,
  queryFn: async ({ signal }) => {
    const previous = queryClient.getQueryData<MentorState>(MENTOR_KEY);
    const next = await agentsRequest<MentorState>("/mentor", { signal });
    if (previous?.running && !next.running) {
      announceMentor(next.lastReport);
      void refreshAgentData({ skipMentor: true });
    }
    return next;
  },
  refetchInterval: (query) => (query.state.data?.running ? MENTOR_POLL_MS : false),
});

export const usageQuery = queryOptions({
  queryKey: USAGE_KEY,
  queryFn: ({ signal }) => agentsRequest<AgentsUsage>("/agents/usage", { signal }),
  // The first count reads the week's transcripts in the background; ask again in a moment.
  refetchInterval: (query) =>
    query.state.data && !query.state.data.ready && query.state.dataUpdateCount <= USAGE_MAX_RETRIES
      ? USAGE_RETRY_MS
      : false,
});

export const skillsQuery = queryOptions({
  queryKey: SKILLS_KEY,
  queryFn: ({ signal }) =>
    agentsRequest<AgentSkill[]>("/agents/skills", { signal }).catch(() => []),
  staleTime: Infinity,
});

export const versionsQuery = (agentId: string) =>
  queryOptions({
    queryKey: versionsKey(agentId),
    queryFn: ({ signal }) =>
      agentsRequest<AgentVersion[]>(`/agents/${agentId}/versions`, { signal }),
  });

export const refreshAgentData = async ({ skipMentor = false } = {}) => {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: AGENTS_KEY, exact: true }),
    queryClient.invalidateQueries({ queryKey: SUGGESTIONS_KEY }),
    queryClient.invalidateQueries({ queryKey: COMMENTS_KEY }),
    queryClient.invalidateQueries({ queryKey: ["agent-versions"] }),
    skipMentor ? null : queryClient.invalidateQueries({ queryKey: MENTOR_KEY }),
  ]);
};

export const mergeAgent = (agentId: string, changes: AgentChanges) =>
  queryClient.setQueryData<Agent[]>(AGENTS_KEY, (list) =>
    list?.map((agent) => (agent.id === agentId ? { ...agent, ...changes } : agent)),
  );

export const agentOf = (agentId: string | null) =>
  queryClient.getQueryData<Agent[]>(AGENTS_KEY)?.find((agent) => agent.id === agentId);

export const patchAgent = (agentId: string, changes: AgentChanges) =>
  agentsRequest<Agent>(`/agents/${agentId}`, { method: "PATCH", body: changes });
