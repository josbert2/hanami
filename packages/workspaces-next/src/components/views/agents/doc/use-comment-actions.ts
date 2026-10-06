import { useMutation } from "@tanstack/react-query";
import { notify } from "@/components/notify/notify";
import { agentsRequest } from "../agents-api";
import { refreshAgentData } from "../agents-queries";

type CommentAction =
  | { kind: "propose" | "ignore" | "resolve"; commentId: string }
  | { kind: "add"; agentId: string; text: string };

const requestFor = (action: CommentAction) => {
  if (action.kind === "add")
    return agentsRequest("/agent-comments", {
      method: "POST",
      body: { agentId: action.agentId, text: action.text },
    });
  if (action.kind === "resolve")
    return agentsRequest(`/agent-comments/${action.commentId}`, {
      method: "PATCH",
      body: { resolved: true },
    });
  return agentsRequest(`/agent-comments/${action.commentId}/${action.kind}`, { method: "POST" });
};

export const useCommentActions = () => {
  const mutation = useMutation({
    mutationFn: requestFor,
    onSuccess: () => refreshAgentData(),
    onError: (error) => notify({ kind: "error", title: "No se pudo", body: error.message }),
  });
  return (action: CommentAction) =>
    mutation.mutateAsync(action).then(
      () => true,
      () => false,
    );
};
