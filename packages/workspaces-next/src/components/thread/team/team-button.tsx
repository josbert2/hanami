import { useQuery, useQueryClient } from "@tanstack/react-query";
import { officeHydrationQuery } from "./office-sync";
import { useNavigate } from "@tanstack/react-router";
import { setTeamSize, type TeamAgent, teamQueryKey } from "@/api/team";
import { Face, badgeOf } from "./team-chat";
import { agentFace } from "./team-names";
import { useTeamOfficeStore } from "./team-office-store";
import { Suspense, lazy } from "react";
import { useTeam } from "./use-team";
import { useTeamNotices } from "./use-team-notices";

// The office (its map and studio) loads when it opens.
const TeamOffice = lazy(() => import("./team-office").then((module) => ({ default: module.TeamOffice })));

// Agentes de la sesión, next to Plan: their faces with the tab's state signals. A click opens the team office (map and
// chat) as its own screen; «Volver al chat» brings the session back.
export const TeamButton = ({ workspaceId, workspaceName, sessionId }: { workspaceId: string; workspaceName: string; sessionId: string | null }) => {
  const team = useTeam(sessionId);
  const { unread, waiting } = useTeamNotices(sessionId, team);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isOfficeOpen = useTeamOfficeStore((state) => state.isOpen);
  // The office opens once the server's copy is in (or the server didn't answer): the Estudio reads it while rendering.
  const hydration = useQuery({ ...officeHydrationQuery, enabled: isOfficeOpen });
  const isOfficeReady = hydration.isFetched;
  const { open: openOffice, close: closeOffice } = useTeamOfficeStore.getState();

  if (!sessionId || !team || !team.agents.length) return null;
  const busy = team.agents.filter((agent) => agent.state !== "idle").length;
  const openAgentSession = (agent: TeamAgent) => {
    if (!agent.sessionId) return;
    closeOffice();
    void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId, sessionId: agent.sessionId } });
  };

  return (
    <div className="team">
      <button
        type="button"
        className="team-trigger"
        aria-label={`Oficina del equipo: ${busy} de ${team.agents.length} agentes ocupados${team.queue.length ? `, ${team.queue.length} en cola` : ""}`}
        data-tip="Oficina del equipo"
        onClick={() => openOffice()}
      >
        <span className="team-faces">
          {team.agents.map((agent) => (
            <Face key={agent.number} who={agentFace(agent)} badge={badgeOf(agent)} />
          ))}
        </span>
        {team.queue.length ? <span className="team-queue-count">+{team.queue.length}</span> : null}
        {waiting || unread ? (
          <span className={`team-unread${waiting ? " is-waiting" : ""}`} title={waiting ? "Un agente te espera" : `${unread} ${unread === 1 ? "respuesta nueva" : "respuestas nuevas"}`}>
            {waiting || unread}
          </span>
        ) : null}
      </button>
      {isOfficeOpen && isOfficeReady ? (
        <Suspense fallback={null}>
        <TeamOffice
          workspaceId={workspaceId}
          workspaceName={workspaceName}
          sessionId={sessionId}
          title={document.getElementById("thread-title")?.textContent?.trim() ?? ""}
          team={team}
          onOpenAgent={openAgentSession}
          onResize={(size) => void setTeamSize(sessionId, workspaceId, size).then((next) => queryClient.setQueryData(teamQueryKey(sessionId), next))}
          onClose={closeOffice}
        />
        </Suspense>
      ) : null}
    </div>
  );
};
