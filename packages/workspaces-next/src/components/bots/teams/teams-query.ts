import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { apiRequest } from "@/api/client";
import type { Run } from "@/api/types";
import { useRunsStore } from "@/live/runs-store";

// Equipos de bots (packages/workspaces/bot-equipos.mjs): categorías con bots, tareas que corren en paralelo y el
// nivel que cada bot gana con lo que aprende.

export interface TeamCategory {
  id: string;
  name: string;
  bots: string[];
  // Dirección: su bot reparte la tarea en fases y revisa al final, en vez de que todos arranquen a la vez.
  lead?: boolean;
}

export interface BotTeam {
  id: string;
  name: string;
  workspaceId: string | null;
  categories: TeamCategory[];
  createdAt: string;
}

export interface TeamTaskRun {
  botId: string;
  categoryId: string;
  runId: string | null;
  workspaceId?: string;
  sessionId?: string | null;
  state: Run["state"];
  startedAt: number;
  endedAt?: number;
  result?: string;
  botName?: string;
  // Con director: «plan», «trabajo» (en la fase `wave`) o «revision».
  step?: "" | "plan" | "trabajo" | "revision";
  wave?: number;
}

export interface TeamTask {
  id: string;
  teamId: string;
  text: string;
  categoryIds: string[];
  createdAt: number;
  runs: TeamTaskRun[];
  phase?: "plan" | "trabajo" | "revision" | "lista" | "detenida";
  wave?: number;
  plan?: { summary: string; waves: { categoryId: string; text: string }[][] };
}

export interface BotLevel {
  xp: number;
  level: number;
  from: number;
  to: number;
  learned: number;
  tasks: number;
  lastLearned: string[];
}

export const botTeamsQuery = queryOptions({
  queryKey: ["bot-equipos"],
  queryFn: ({ signal }) => apiRequest<{ teams: BotTeam[]; tasks: TeamTask[]; levels: Record<string, BotLevel> }>("/bot-equipos", { signal }),
});

// El equipo abierto en la vista Equipos.
export const useActiveTeamStore = create<{ teamId: string | null; setTeamId: (teamId: string | null) => void }>()(
  persist((set) => ({ teamId: null, setTeamId: (teamId) => set({ teamId }) }), { name: "lens-ws-bot-team" }),
);

export const useTeamMutations = () => {
  const queryClient = useQueryClient();
  const refresh = () => void queryClient.invalidateQueries({ queryKey: botTeamsQuery.queryKey });
  const create = useMutation({ mutationFn: (body: { name: string; workspaceId: string | null }) => apiRequest<{ team: BotTeam }>("/bot-equipos", { method: "POST", body }), onSuccess: refresh });
  const update = useMutation({
    mutationFn: ({ id, ...body }: { id: string; name?: string; categories?: TeamCategory[]; workspaceId?: string | null }) => apiRequest<{ team: BotTeam }>(`/bot-equipos/${id}`, { method: "PATCH", body }),
    // La lista cambia al instante; si el servidor no la guarda, vuelve a la que tiene.
    onMutate: ({ id, ...changes }) =>
      queryClient.setQueryData(botTeamsQuery.queryKey, (data) => (data ? { ...data, teams: data.teams.map((team) => (team.id === id ? { ...team, ...changes } : team)) } : data)),
    onSettled: refresh,
  });
  const remove = useMutation({ mutationFn: (id: string) => apiRequest(`/bot-equipos/${id}`, { method: "DELETE" }), onSuccess: refresh });
  const launch = useMutation({
    mutationFn: ({ id, text, categoryIds }: { id: string; text: string; categoryIds: string[] }) => apiRequest<{ task: TeamTask }>(`/bot-equipos/${id}/tareas`, { method: "POST", body: { text, categoryIds } }),
    onSuccess: refresh,
  });
  return { create, update, remove, launch };
};

// El estado de un bot en una tarea: el de su corrida en vivo si la hay, si no el que guardó el servidor al cerrar.
export type LaneState = "cola" | "trabaja" | "espera" | "listo" | "fallo";
const LANE_OF: Record<Run["state"], LaneState> = { working: "trabaja", approval: "espera", finished: "listo", error: "fallo", stopped: "fallo" };

export const useLiveTaskRun = (run: TeamTaskRun) => {
  const live = useRunsStore((state) => (run.runId ? (state.runs[run.runId] ?? state.finishedRuns[run.runId]) : undefined));
  const isServerDone = run.state !== "working" && run.state !== "approval";
  // Lo guardado manda cuando ya cerró: el «working» de un hello viejo no lo revive.
  const state: Run["state"] = isServerDone ? run.state : (live?.state ?? run.state);
  return {
    lane: (run.runId ? LANE_OF[state] : "cola") as LaneState,
    activity: isServerDone ? undefined : live?.activity,
    sessionId: live?.sessionId ?? run.sessionId ?? null,
    endedAt: run.endedAt ?? (isServerDone ? undefined : live?.endedAt),
  };
};
