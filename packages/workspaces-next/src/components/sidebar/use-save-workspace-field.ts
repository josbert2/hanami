import { useMutation, useQueryClient } from "@tanstack/react-query";
import { workspacesQuery } from "@/api/queries";
import { MODEL_FIELDS } from "./sidebar-constants";
import { sendJson, type WorkspaceChanges } from "./sidebar-api";

interface WorkspaceFieldSave {
  workspaceId: string;
  changes: WorkspaceChanges;
}

// The change shows at once (the cache is the source of truth); the PATCH runs behind it and, as in the legacy,
// a failure is ignored.
export const useSaveWorkspaceField = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ workspaceId, changes }: WorkspaceFieldSave) => sendJson<unknown>(`/workspaces/${workspaceId}`, "PATCH", changes).catch(() => null),
    onMutate: ({ workspaceId, changes }) => {
      queryClient.setQueryData(workspacesQuery.queryKey, (workspaces) => workspaces?.map((workspace) => (workspace.id === workspaceId ? { ...workspace, ...changes } : workspace)));
    },
    onSuccess: (_result, { workspaceId, changes }) => {
      if (Object.keys(changes).some((field) => MODEL_FIELDS.includes(field))) void queryClient.invalidateQueries({ queryKey: ["workspaces", workspaceId, "detail"] });
    },
  });
};
