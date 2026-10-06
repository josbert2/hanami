import { queryOptions } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import type { ComposerConfig, ComposerWorkspace, LibraryAgent, MentionResults, MessageRequest, SentRun, SlashCommand } from "./composer-types";
import { AGENTS_STALE_MS } from "./composer-constants";

const EMPTY_MENTIONS: MentionResults = { apps: [], files: [] };

export const composerConfigQuery = queryOptions({
  queryKey: ["config"],
  queryFn: ({ signal }) => apiRequest<ComposerConfig>("/config", { signal }),
  staleTime: Infinity,
});

export const composerWorkspaceQuery = (workspaceId: string) =>
  queryOptions({
    queryKey: ["workspaces", workspaceId, "detail"],
    queryFn: ({ signal }) => apiRequest<ComposerWorkspace>(`/workspaces/${workspaceId}`, { signal }),
  });

export const slashCommandsQuery = (workspaceId: string) =>
  queryOptions({
    queryKey: ["workspaces", workspaceId, "commands"],
    queryFn: ({ signal }) => apiRequest<SlashCommand[]>(`/workspaces/${workspaceId}/commands`, { signal }).catch(() => []),
    staleTime: Infinity,
  });

export const mentionsQuery = (workspaceId: string, query: string) =>
  queryOptions({
    queryKey: ["workspaces", workspaceId, "mentions", query],
    queryFn: ({ signal }) => apiRequest<MentionResults>(`/workspaces/${workspaceId}/mentions?q=${encodeURIComponent(query)}`, { signal }).catch(() => EMPTY_MENTIONS),
  });

export const agentLibraryQuery = queryOptions({
  queryKey: ["agents"],
  queryFn: ({ signal }) => apiRequest<LibraryAgent[]>("/agents", { signal }),
  staleTime: AGENTS_STALE_MS,
});

export const postMessage = (workspaceId: string, body: MessageRequest) => apiRequest<SentRun>(`/workspaces/${workspaceId}/messages`, { method: "POST", body });

export const stopRun = (runId: string) => apiRequest<unknown>(`/runs/${runId}/stop`, { method: "POST" }).catch(() => {});

export const patchWorkspace = (workspaceId: string, fields: Partial<ComposerWorkspace>) =>
  fetch(`/api/workspaces/${workspaceId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(fields) }).catch(() => {});
