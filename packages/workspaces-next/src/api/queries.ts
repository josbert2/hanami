import { queryOptions } from "@tanstack/react-query";
import { apiRequest } from "./client";
import type { FondosResponse, ProfilesResponse, Session, SyncCheck, SyncDevice, SyncStatus, Workspace } from "./types";

export const syncStatusQuery = queryOptions({
  queryKey: ["sync"],
  queryFn: ({ signal }) => apiRequest<SyncStatus>("/sync", { signal }),
});

// Galería de fondos del login y la bienvenida: un servidor aparte (packages/fondos-server, servicio lens-fondos).
// Si no responde, el login y la bienvenida usan los que vienen con la app.
export const FONDOS_URL = "http://localhost:4395";
export const fondosQuery = queryOptions({
  queryKey: ["fondos"],
  queryFn: async ({ signal }) => {
    const response = await fetch(`${FONDOS_URL}/api/fondos`, { signal });
    if (!response.ok) throw new Error(`Fondos: ${response.status}`);
    return (await response.json()) as FondosResponse;
  },
  staleTime: 5 * 60_000,
  retry: false,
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
