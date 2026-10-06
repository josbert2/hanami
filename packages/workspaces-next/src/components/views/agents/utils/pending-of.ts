import type { AgentSuggestion } from "../agents-types";

export const pendingOf = (suggestions: AgentSuggestion[], agentId?: string) =>
  suggestions.filter(
    (suggestion) => suggestion.status === "pending" && (!agentId || suggestion.agentId === agentId),
  );
