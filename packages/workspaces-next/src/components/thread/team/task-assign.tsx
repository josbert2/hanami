import { useQueryClient } from "@tanstack/react-query";
import { assignTeamTasks, teamQueryKey } from "@/api/team";
import { notify } from "@/components/notify/notify";
import { useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { useChecklistStore } from "@/components/thread/checklist/checklist-store";
import { useTeam } from "./use-team";
import { agentFace, agentName } from "./team-names";
import { faceStyle } from "./team-characters";

const sessionTitle = () => document.getElementById("thread-title")?.textContent?.trim() ?? "";

// Sends tasks to the session's agents: each goes to the first free one (or the one given), the rest wait in the queue.
export const useAssignToTeam = () => {
  const queryClient = useQueryClient();
  const workspaceId = useCurrentWorkspaceId();
  const sessionId = useChecklistStore((state) => state.current.sessionId);
  return async (tasks: string[], agent: number | null = null) => {
    if (!workspaceId || !sessionId) return;
    try {
      const team = await assignTeamTasks(sessionId, { workspaceId, title: sessionTitle(), tasks, agent });
      queryClient.setQueryData(teamQueryKey(sessionId), team);
    } catch (error) {
      notify({ kind: "error", title: "No pude asignar la tarea", body: error instanceof Error ? error.message : "" });
    }
  };
};

// A plan row: «Asignar» (to the first free agent), or the face of the agent already on it, or its place in the queue.
export const TaskAssign = ({ sessionId, text }: { sessionId: string; text: string }) => {
  const team = useTeam(sessionId);
  const assign = useAssignToTeam();
  const workingAgent = team?.agents.find((agent) => agent.task === text && agent.state !== "idle");
  if (workingAgent) {
    return (
      <span className="cl-assigned" title={`${agentName(workingAgent)} está en esta tarea`}>
        <span className="team-face" style={faceStyle(agentFace(workingAgent))} aria-hidden="true" />
      </span>
    );
  }
  const queueIndex = team?.queue.findIndex((item) => item.text === text) ?? -1;
  if (queueIndex >= 0) return <span className="cl-queued">En cola · {queueIndex + 1}º</span>;
  return (
    <button type="button" className="cl-assign" title="Asignar a un agente de la sesión (el primero libre)" aria-label="Asignar a un agente" onClick={() => void assign([text])}>
      <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
        <circle cx="9" cy="8" r="3.2" />
        <path d="M3.5 19c.6-3 2.8-4.6 5.5-4.6s4.9 1.6 5.5 4.6M17 8v6M14 11h6" />
      </svg>
    </button>
  );
};
