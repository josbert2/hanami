import { queryOptions } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import type { DbStatus, ServerSettings, SettingsWorkspace } from "./general-types";

const SETTINGS_FALLBACK: ServerSettings = { defaults: {}, agentationWake: true };

// Same key as the dialogs' settings query: one cached copy of /api/settings, typed with what Ajustes reads.
export const serverSettingsQuery = queryOptions({
  queryKey: ["settings"],
  queryFn: ({ signal }) => apiRequest<ServerSettings>("/settings", { signal }).catch(() => SETTINGS_FALLBACK),
});

export const settingsWorkspacesQuery = queryOptions({
  queryKey: ["workspaces"],
  queryFn: ({ signal }) => apiRequest<SettingsWorkspace[]>("/workspaces", { signal }),
});

export const dbStatusQuery = queryOptions({
  queryKey: ["db"],
  queryFn: ({ signal }) => apiRequest<DbStatus>("/db", { signal }).catch(() => null),
});
