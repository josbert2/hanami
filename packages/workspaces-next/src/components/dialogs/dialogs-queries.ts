import { queryOptions } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import type { AppSettings, BrowseListing, Credential, LensInfo, PathInspection, ProjectSuggestion } from "./dialogs-types";

export const settingsQuery = queryOptions({
  queryKey: ["settings"],
  queryFn: ({ signal }) => apiRequest<AppSettings>("/settings", { signal }).catch((): AppSettings => ({ defaults: {} })),
});

export const suggestionsQuery = queryOptions({
  queryKey: ["suggestions"],
  queryFn: ({ signal }) => apiRequest<ProjectSuggestion[]>("/suggestions", { signal }).catch(() => []),
  staleTime: Infinity,
});

export const fetchListing = (path: string) => apiRequest<BrowseListing>(`/browse?path=${encodeURIComponent(path)}`).catch(() => null);

export const inspectPath = (path: string) => apiRequest<PathInspection>(`/inspect?path=${encodeURIComponent(path)}`);

export const lensQuery = (workspaceId: string) =>
  queryOptions({
    queryKey: ["workspaces", workspaceId, "lens"],
    queryFn: ({ signal }) => apiRequest<LensInfo>(`/workspaces/${workspaceId}/lens`, { signal }).catch(() => null),
  });

export const credentialsQuery = (workspaceId: string) =>
  queryOptions({
    queryKey: ["workspaces", workspaceId, "credentials"],
    queryFn: ({ signal }) => apiRequest<Credential[]>(`/workspaces/${workspaceId}/credentials`, { signal }).catch(() => []),
  });

export const revealPassword = (workspaceId: string, credentialId: string) => apiRequest<{ password: string }>(`/workspaces/${workspaceId}/credentials/${credentialId}/reveal`).then((result) => result.password);
