import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { apiRequest } from "@/api/client";
import { sessionsQuery } from "@/api/queries";
import { composerConfigQuery } from "@/components/composer/composer-queries";
import { composerActions } from "@/components/composer/composer-store";
import type { MessageRequest, SentRun } from "@/components/composer/composer-types";
import { useRunsStore } from "@/live/runs-store";
import { SEND_SESSIONS_PER_WORKSPACE } from "./notes-constants";
import type { SendRequest, SendTarget, WorkspaceWithModel } from "./notes-types";

const WORKSPACES_KEY = ["workspaces"];

interface PostMessageVariables {
  workspaceId: string;
  body: MessageRequest;
}

const busySessionIds = () => new Set(Object.values(useRunsStore.getState().runs).flatMap((run) => (run.sessionId ? [run.sessionId] : [])));

// Send a note to a session you pick: it arrives as a message there, with that workspace's model and access. A session
// that is busy gets it in its queue, sent as soon as it finishes, like a message you queue yourself.
export const useNoteTargets = () => {
  const queryClient = useQueryClient();
  const { mutateAsync: postMessage } = useMutation({ mutationFn: ({ workspaceId, body }: PostMessageVariables) => apiRequest<SentRun>(`/workspaces/${workspaceId}/messages`, { method: "POST", body }) });

  const fetchWorkspaces = useCallback(
    () => queryClient.fetchQuery({ queryKey: WORKSPACES_KEY, queryFn: ({ signal }) => apiRequest<WorkspaceWithModel[]>("/workspaces", { signal }) }),
    [queryClient],
  );

  const listTargets = useCallback(async (): Promise<SendTarget[]> => {
    const workspaces = await fetchWorkspaces();
    const perWorkspace = await Promise.all(workspaces.map((workspace) => queryClient.fetchQuery(sessionsQuery(workspace.id)).catch(() => [])));
    const busy = busySessionIds();
    return workspaces
      .map((workspace, index) => ({
        workspaceId: workspace.id,
        workspaceName: workspace.name,
        color: workspace.color,
        lastActivity: workspace.lastActivity ?? 0,
        sessions: [...(perWorkspace[index] ?? [])]
          .sort((first, second) => (second.lastModified ?? 0) - (first.lastModified ?? 0))
          .slice(0, SEND_SESSIONS_PER_WORKSPACE)
          .map((session) => ({ sessionId: session.sessionId, title: session.title, lastModified: session.lastModified, isBusy: busy.has(session.sessionId) })),
      }))
      .sort((first, second) => second.lastActivity - first.lastActivity);
  }, [fetchWorkspaces, queryClient]);

  const sendNote = useCallback(
    async ({ workspaceId, sessionId, text }: SendRequest): Promise<"queued" | "sent"> => {
      const workspace = (await fetchWorkspaces()).find((candidate) => candidate.id === workspaceId);
      if (!workspace) throw new Error("Ese workspace ya no existe");
      const config = await queryClient.fetchQuery(composerConfigQuery).catch(() => null);
      const settings = { model: workspace.model ?? config?.models[0]?.id ?? "", effort: workspace.effort ?? config?.efforts[0] ?? "", access: workspace.access ?? config?.access[0]?.id ?? "" };
      const enqueue = (queueKey: string): "queued" => {
        const { queues, setQueue } = composerActions();
        setQueue(queueKey, [...(queues[queueKey] ?? []), { id: crypto.randomUUID(), workspaceId, text, images: [], ...settings }]);
        return "queued";
      };
      if (sessionId && busySessionIds().has(sessionId)) return enqueue(sessionId);
      try {
        const run = await postMessage({ workspaceId, body: { text, images: [], sessionId: sessionId ?? null, ...settings } });
        useRunsStore.getState().receiveRun({ ...run, sessionId: run.sessionId ?? null });
        void queryClient.invalidateQueries({ queryKey: ["workspaces", workspaceId, "sessions"] });
        return "sent";
      } catch (error) {
        if (sessionId && error instanceof Error && /ya está trabajando/.test(error.message)) return enqueue(sessionId);
        throw error;
      }
    },
    [fetchWorkspaces, postMessage, queryClient],
  );

  return { listTargets, sendNote };
};
