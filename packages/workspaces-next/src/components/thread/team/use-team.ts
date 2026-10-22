import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchTeam, teamQueryKey, type TeamSnapshot } from "@/api/team";
import { useLiveEvent } from "@/live/use-live-event";

const DEFAULT_TEAM_SIZE = 3;
// Before the first task the server has no team for the session: its default agents, all free.
const DEFAULT_TEAM: TeamSnapshot = {
  size: DEFAULT_TEAM_SIZE,
  agents: Array.from({ length: DEFAULT_TEAM_SIZE }, (_unused, index) => ({ number: index + 1, sessionId: null, runId: null, task: null, startedAt: null, state: "idle", activity: null, lastState: null, waitingFor: null })),
  queue: [],
  log: [],
};

// The session's agents, refreshed when the server says the team changed or any run moved (an agent's run is a run).
export const useTeam = (sessionId: string | null) => {
  const queryClient = useQueryClient();
  const team = useQuery({
    queryKey: teamQueryKey(sessionId ?? ""),
    queryFn: ({ signal }) => fetchTeam(sessionId ?? "", signal),
    enabled: Boolean(sessionId),
  });
  useLiveEvent("team", (event) => {
    if (sessionId && event.parentSessionId === sessionId) void queryClient.invalidateQueries({ queryKey: teamQueryKey(sessionId) });
  });
  if (!team.data) return null;
  return team.data.agents.length ? team.data : DEFAULT_TEAM;
};
