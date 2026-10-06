import { useQueryClient } from "@tanstack/react-query";
import { refreshAgentData, SUGGESTIONS_KEY } from "../agents-queries";
import { useAgentsStore } from "../agents-store";
import type { Agent, AgentSuggestion, MemoryFact } from "../agents-types";
import { useSaveAgent } from "../use-save-agent";
import { useSuggestionActions } from "./use-suggestion-actions";

export const useMemoryActions = (agent: Agent) => {
  const saveAgent = useSaveAgent();
  const queryClient = useQueryClient();
  const { decideAsync } = useSuggestionActions();
  const memory = agent.memory ?? [];
  const setUi = useAgentsStore.setState;

  return {
    startAdd: () => setUi({ isAddingFact: true, editingFactId: null }),
    startEdit: (factId: string | undefined) =>
      setUi({ editingFactId: factId ?? null, isAddingFact: false }),
    cancel: (input: HTMLInputElement | null) => {
      input?.blur();
      setUi({ isAddingFact: false, editingFactId: null });
    },
    saveNew: (input: HTMLInputElement | null) => {
      const text = input?.value.trim();
      if (!text) return;
      setUi({ isAddingFact: false });
      input?.blur();
      void saveAgent(agent.id, {
        memory: [...memory, { text, source: "tu", at: Date.now(), status: "approved" }],
      });
    },
    saveEdit: (factId: string | undefined, input: HTMLInputElement | null) => {
      const text = input?.value.trim();
      setUi({ editingFactId: null });
      input?.blur();
      if (text)
        void saveAgent(agent.id, {
          memory: memory.map((fact) => (fact.id === factId ? { ...fact, text } : fact)),
        });
    },
    remove: (factId: string | undefined) =>
      void saveAgent(agent.id, { memory: memory.filter((fact) => fact.id !== factId) }),
    decide: async (fact: MemoryFact, isApproved: boolean) => {
      const suggestions = queryClient.getQueryData<AgentSuggestion[]>(SUGGESTIONS_KEY) ?? [];
      const suggestion = fact.suggestionId
        ? suggestions.find(
            (candidate) => candidate.id === fact.suggestionId && candidate.status === "pending",
          )
        : undefined;
      if (suggestion)
        return void decideAsync(suggestion.id, isApproved ? "accept" : "reject").catch(
          () => undefined,
        );
      await saveAgent(agent.id, {
        memory: isApproved
          ? memory.map((candidate) =>
              candidate.id === fact.id ? { ...candidate, status: "approved" } : candidate,
            )
          : memory.filter((candidate) => candidate.id !== fact.id),
      });
      await refreshAgentData();
    },
  };
};
