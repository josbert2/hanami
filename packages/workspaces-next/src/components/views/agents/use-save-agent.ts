import { useMutation } from "@tanstack/react-query";
import { notify } from "@/components/notify/notify";
import { queryClient } from "@/query-client";
import { mergeAgent, patchAgent, versionsKey } from "./agents-queries";
import { useAgentsStore } from "./agents-store";
import type { AgentChanges } from "./agents-types";

interface SaveAgentInput {
  agentId: string;
  changes: AgentChanges;
  isQuiet?: boolean;
}

const setSaveState = (saveState: string) => useAgentsStore.setState({ saveState });

// Saves show at once in the cache (as the legacy assigned them onto the agent) and merge what the server kept.
export const useSaveAgent = () => {
  const mutation = useMutation({
    mutationFn: ({ agentId, changes }: SaveAgentInput) => patchAgent(agentId, changes),
    onMutate: ({ agentId, changes, isQuiet }) => {
      mergeAgent(agentId, changes);
      if (!isQuiet) setSaveState("Guardando…");
    },
    onSuccess: (saved, { agentId, changes, isQuiet }) => {
      mergeAgent(agentId, saved);
      if (isQuiet) return;
      setSaveState("Guardado");
      if (changes.prompt !== undefined)
        void queryClient.invalidateQueries({ queryKey: versionsKey(agentId) });
    },
    onError: (error, { isQuiet }) => {
      if (isQuiet) return;
      setSaveState("No se guardó");
      notify({ kind: "error", title: "No se guardó el agente", body: error.message });
    },
  });
  return (agentId: string, changes: AgentChanges, { isQuiet = false } = {}) =>
    mutation.mutateAsync({ agentId, changes, isQuiet }).catch(() => undefined);
};
