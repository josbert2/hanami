import { queryOptions } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import type { Run } from "@/api/types";
import type { IconSets, Palette, Studio, StudioConfig, StudioPin } from "./studio-types";

export const studiosQuery = (workspaceId: string) =>
  queryOptions({
    queryKey: ["studio", workspaceId],
    queryFn: ({ signal }) => apiRequest<Studio[]>(`/workspaces/${workspaceId}/studio`, { signal }),
  });

export const palettesQuery = queryOptions({
  queryKey: ["studio", "palettes"],
  queryFn: ({ signal }) => apiRequest<Palette[]>("/studio/palettes", { signal }),
});

export const projectTokensQuery = (workspaceId: string) =>
  queryOptions({
    queryKey: ["studio", workspaceId, "tokens"],
    queryFn: ({ signal }) => apiRequest<Palette | null>(`/workspaces/${workspaceId}/studio/tokens`, { signal }),
    staleTime: 5 * 60_000,
  });

export const iconSetsQuery = queryOptions({
  queryKey: ["studio", "icon-sets"],
  queryFn: ({ signal }) => apiRequest<IconSets>("/studio/icon-sets", { signal }).catch(() => ({ sets: [], preferred: null })),
  staleTime: Infinity,
});

export const createStudio = (workspaceId: string, body: { config: Partial<StudioConfig> & { paletteId?: string }; parentSessionId: string | null }) =>
  apiRequest<{ studio: Studio; run: Run }>(`/workspaces/${workspaceId}/studio`, { method: "POST", body });

export const importMockup = (workspaceId: string, mockupId: string) => apiRequest<Studio>(`/workspaces/${workspaceId}/studio/import`, { method: "POST", body: { mockupId } });

export const saveStudioVersion = (workspaceId: string, studioId: string) => apiRequest<Studio>(`/workspaces/${workspaceId}/studio/${studioId}/versions`, { method: "POST", body: {} });

export const restoreStudioVersion = (workspaceId: string, studioId: string, version: number) =>
  apiRequest<Studio>(`/workspaces/${workspaceId}/studio/${studioId}/restore`, { method: "POST", body: { version } });

export const switchStudioSession = (workspaceId: string, studioId: string, sessionId: string | null) =>
  apiRequest<Studio>(`/workspaces/${workspaceId}/studio/${studioId}/session`, { method: "POST", body: { sessionId } });

export const updateStudio = (workspaceId: string, studioId: string, changes: { title?: string; favorites?: string[] }) =>
  apiRequest<Studio>(`/workspaces/${workspaceId}/studio/${studioId}`, { method: "PATCH", body: changes });

export const deleteStudio = (workspaceId: string, studioId: string) => apiRequest<{ ok: true }>(`/workspaces/${workspaceId}/studio/${studioId}`, { method: "DELETE" });

export const sendStudioChanges = (workspaceId: string, studioId: string, body: { text: string; pins: StudioPin[]; skills: string[]; agent: string; images?: { mediaType: string; data: string }[] }) =>
  apiRequest<Run>(`/workspaces/${workspaceId}/studio/${studioId}/message`, { method: "POST", body });

export const implementFrame = (workspaceId: string, studioId: string, file: string) =>
  apiRequest<Run>(`/workspaces/${workspaceId}/studio/${studioId}/implement`, { method: "POST", body: { file } });

export const savePalette = (palette: Palette) => apiRequest<Palette>("/studio/palettes", { method: "POST", body: palette });
export const deletePalette = (paletteId: string) => apiRequest<{ ok: true }>(`/studio/palettes/${paletteId}`, { method: "DELETE" });

export const frameUrl = (studioId: string, file: string, version: number | null, stamp: number | null) =>
  `/api/studio/files/${studioId}/${version ? `versions/v${version}/` : ""}${file}${stamp ? `?t=${Math.round(stamp)}` : ""}`;
