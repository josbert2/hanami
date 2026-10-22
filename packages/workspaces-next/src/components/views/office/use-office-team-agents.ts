import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { allTeamsQueryKey, fetchAllTeams, type TeamAgent } from "@/api/team";
import { useLiveEvent } from "@/live/use-live-event";
import type { OfficeTeamAgent } from "./map/office-map-engine";
import type { OfficeStatus } from "./office-types";

const NO_AGENTS: OfficeTeamAgent[] = [];

const officeStatusOf = (agent: TeamAgent): OfficeStatus => {
  if (agent.waitingFor) return "approval";
  if (agent.state === "idle") return agent.lastState === "error" ? "error" : "idle";
  return agent.state;
};

const agentText = (agent: TeamAgent) => {
  if (agent.waitingFor) return `Espera a ${agent.waitingFor.label}: ${agent.waitingFor.file.split("/").pop() ?? ""}`;
  return agent.state === "idle" ? "Libre" : (agent.task ?? agent.activity ?? "");
};

// Every session's agents for the office map: an agent that never got a task stays off the map.
export const useOfficeTeamAgents = () => {
  const queryClient = useQueryClient();
  const teams = useQuery({ queryKey: allTeamsQueryKey, queryFn: ({ signal }) => fetchAllTeams(signal) });
  useLiveEvent("team", () => void queryClient.invalidateQueries({ queryKey: allTeamsQueryKey }));
  return useMemo(
    () =>
      teams.data?.flatMap((team) =>
        team.agents
          .filter((agent) => agent.sessionId || agent.state !== "idle")
          .map((agent) => ({
            key: `${team.parentSessionId}:${agent.number}`,
            workspaceId: team.workspaceId,
            number: agent.number,
            sessionId: agent.sessionId,
            status: officeStatusOf(agent),
            text: agentText(agent),
          })),
      ) ?? NO_AGENTS,
    [teams.data],
  );
};
