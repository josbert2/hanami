import { useQuery, useQueryClient } from "@tanstack/react-query";
import { customizeTeamAgent, type TeamAgent, teamQueryKey } from "@/api/team";
import { notify } from "@/components/notify/notify";
import { apiRequest } from "@/api/client";
import { agentFace } from "./team-names";
import { TeamCharacterPicker } from "./team-character-picker";

interface RoleOption {
  id: string;
  name: string;
  label?: string;
  description?: string;
}

const CLASSIC_FACES = [1, 2, 3, 4];

const rolesQuery = {
  queryKey: ["agents", "roles"] as const,
  queryFn: ({ signal }: { signal: AbortSignal }) => apiRequest<RoleOption[]>("/agents", { signal }).catch(() => []),
};

// «Personalizar»: the slot's role (an agent from the Agentes library: its instructions and model) and its face.
export const TeamCustomize = ({ agent, sessionId, workspaceId, onDone }: { agent: TeamAgent; sessionId: string; workspaceId: string; onDone: () => void }) => {
  const queryClient = useQueryClient();
  const roles = useQuery(rolesQuery).data ?? [];
  const save = async (body: { profileId?: string | null; face?: number | null; character?: string | null }) => {
    try {
      queryClient.setQueryData(teamQueryKey(sessionId), await customizeTeamAgent(sessionId, agent.number, { workspaceId, ...body }));
    } catch (error) {
      notify({ kind: "error", title: "No pude guardar el cambio", body: error instanceof Error ? error.message : "" });
    }
  };
  const selected = roles.find((role) => role.id === agent.profile?.id);
  return (
    <div className="tc-custom">
      <label className="tc-custom-field">
        <span className="tc-custom-label">Rol</span>
        <select value={agent.profile?.id ?? ""} onChange={(event) => void save({ profileId: event.target.value || null })}>
          <option value="">Sin rol · Agente {agent.number}</option>
          {roles.map((role) => (
            <option key={role.id} value={role.id}>
              {role.name}
              {role.label ? ` · ${role.label}` : ""}
            </option>
          ))}
        </select>
      </label>
      {selected?.description ? <p className="tc-custom-hint">{selected.description}</p> : null}
      <div className="tc-custom-field">
        <span className="tc-custom-label">Personaje</span>
        <TeamCharacterPicker value={agentFace(agent)} classics={CLASSIC_FACES} onPick={(who) => void save(typeof who === "number" ? { face: who } : who === "me" ? { face: null } : { character: who })} />
      </div>
      <p className="tc-custom-hint">Trabaja con las instrucciones y el modelo de su rol. Un rol nuevo empieza con una sesión limpia en su próxima tarea. Los roles se crean en la vista Agentes.</p>
      <div className="tc-acts">
        <button type="button" className="tc-btn" onClick={onDone}>
          Listo
        </button>
      </div>
    </div>
  );
};
