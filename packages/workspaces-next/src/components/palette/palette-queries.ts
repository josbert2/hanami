import { queryOptions } from "@tanstack/react-query";
import { workspacesQuery } from "@/api/queries";
import { apiRequest } from "@/api/client";
import type { Session } from "@/api/types";
import { queryClient } from "@/query-client";
import { PALETTE_SESSIONS_FRESH_MS } from "./palette-constants";
import type { ConversationMatch, PaletteSession } from "./palette-types";

// Every workspace's sessions, newest first; read again at most every 30 s while the palette opens.
export const paletteSessionsQuery = queryOptions({
  queryKey: ["palette", "sessions"],
  queryFn: async (): Promise<PaletteSession[]> => {
    const workspaces = await queryClient.ensureQueryData(workspacesQuery).catch(() => []);
    const lists = await Promise.all(
      workspaces.map((workspace) =>
        apiRequest<Session[]>(`/workspaces/${workspace.id}/sessions`)
          .then((sessions) => sessions.map((session) => ({ ...session, workspaceId: workspace.id })))
          .catch((): PaletteSession[] => []),
      ),
    );
    return lists.flat().sort((first, second) => (second.lastModified ?? 0) - (first.lastModified ?? 0));
  },
  staleTime: PALETTE_SESSIONS_FRESH_MS,
});

export const searchConversations = (query: string) => apiRequest<ConversationMatch[]>(`/search?q=${encodeURIComponent(query)}`).catch((): ConversationMatch[] => []);
