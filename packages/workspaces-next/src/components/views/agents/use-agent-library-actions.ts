import { GEMS, SHAPES } from "@legacy-ui/agent-avatar.js";
import { useMutation } from "@tanstack/react-query";
import { notify } from "@/components/notify/notify";
import { queryClient } from "@/query-client";
import { agentsRequest } from "./agents-api";
import { AGENTS_KEY } from "./agents-queries";
import { agentsActions } from "./agents-store";
import type { Agent } from "./agents-types";
import { randomItem } from "./utils/random-item";

export const useCreateAgent = () =>
  useMutation({
    mutationFn: () =>
      agentsRequest<Agent>("/agents", {
        method: "POST",
        body: {
          name: "Nuevo agente",
          avatar: { shape: randomItem(SHAPES), emotion: "curious", color: randomItem(GEMS)?.[0] },
        },
      }),
    onSuccess: (agent) => {
      queryClient.setQueryData<Agent[]>(AGENTS_KEY, (list) => [...(list ?? []), agent]);
      agentsActions().select(agent.id);
      agentsActions().openEditor(agent.id);
    },
  });

export const useRestoreAgents = () =>
  useMutation({
    mutationFn: () => agentsRequest<Agent[]>("/agents/restore", { method: "POST" }),
    onSuccess: (list) => {
      if (Array.isArray(list)) queryClient.setQueryData(AGENTS_KEY, list);
      notify({
        kind: "info",
        title: "Agentes de fábrica de vuelta",
        body: "Los que habías borrado volvieron; los que editaste siguen como los dejaste.",
      });
    },
  });

export const useDeleteAgent = () =>
  useMutation({
    mutationFn: (agentId: string) =>
      agentsRequest(`/agents/${agentId}`, { method: "DELETE" }).catch(() => undefined),
    onSuccess: (_result, agentId) =>
      queryClient.setQueryData<Agent[]>(AGENTS_KEY, (list) =>
        list?.filter((agent) => agent.id !== agentId),
      ),
  });
