import { useMutation } from "@tanstack/react-query";
import { notify } from "@/components/notify/notify";
import { agentsRequest } from "../agents-api";
import { refreshAgentData } from "../agents-queries";
import type { AcceptAllResult } from "../agents-types";
import { plural } from "../utils/plural";

type Decision = "accept" | "reject";

interface DecideInput {
  suggestionId: string;
  decision: Decision;
}

const failed = (error: Error) =>
  notify({ kind: "error", title: "No se pudo", body: error.message });

export const useSuggestionActions = () => {
  const decideMutation = useMutation({
    mutationFn: ({ suggestionId, decision }: DecideInput) =>
      agentsRequest(`/agent-suggestions/${suggestionId}/${decision}`, { method: "POST" }),
    onSuccess: () => refreshAgentData(),
    onError: failed,
  });
  const acceptAllMutation = useMutation({
    mutationFn: (agentId: string) =>
      agentsRequest<AcceptAllResult>("/agent-suggestions/accept-all", {
        method: "POST",
        body: { agentId },
      }),
    onSuccess: (result) => {
      const [firstFailure] = result.failed ?? [];
      if (firstFailure)
        notify({
          kind: "error",
          title: `${plural(result.failed.length, "mejora no se pudo", "mejoras no se pudieron")} aplicar`,
          body: firstFailure.error,
        });
      return refreshAgentData();
    },
    onError: failed,
  });
  return {
    decide: (suggestionId: string, decision: Decision) =>
      decideMutation.mutate({ suggestionId, decision }),
    decideAsync: (suggestionId: string, decision: Decision) =>
      decideMutation.mutateAsync({ suggestionId, decision }),
    acceptAll: (agentId: string) => acceptAllMutation.mutate(agentId),
    busyId: decideMutation.isPending ? decideMutation.variables?.suggestionId : null,
    isAcceptingAll: acceptAllMutation.isPending,
  };
};
