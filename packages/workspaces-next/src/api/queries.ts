import { queryOptions } from "@tanstack/react-query";
import { apiRequest } from "./client";
import type { ProfilesResponse, Session, SyncCheck, SyncDevice, SyncStatus, Workspace } from "./types";

export const syncStatusQuery = queryOptions({
  queryKey: ["sync"],
  queryFn: ({ signal }) => apiRequest<SyncStatus>("/sync", { signal }),
});

export const profilesQuery = queryOptions({
  queryKey: ["profiles"],
  queryFn: ({ signal }) => apiRequest<ProfilesResponse>("/profiles", { signal }),
});

// Mientras el servidor se reinicia esto falla: se reintenta solo (hasta cada 5 s) en vez de quedar vacío, que la
// app leería como «no tienes workspaces» y mostraría la pantalla de bienvenida.
export const workspacesQuery = queryOptions({
  queryKey: ["workspaces"],
  queryFn: ({ signal }) => apiRequest<Workspace[]>("/workspaces", { signal }),
  retry: true,
  retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 5000),
});

export const sessionsQuery = (workspaceId: string) =>
  queryOptions({
    queryKey: ["workspaces", workspaceId, "sessions"],
    queryFn: ({ signal }) => apiRequest<Session[]>(`/workspaces/${workspaceId}/sessions`, { signal }),
  });

export const syncDevicesQuery = queryOptions({
  queryKey: ["sync", "devices"],
  queryFn: ({ signal }) => apiRequest<{ devices: SyncDevice[] }>("/sync/devices", { signal }).then((data) => data.devices),
});

export const syncCheckQuery = queryOptions({
  queryKey: ["sync", "check"],
  queryFn: ({ signal }) => apiRequest<SyncCheck>("/sync/check", { signal }),
});
