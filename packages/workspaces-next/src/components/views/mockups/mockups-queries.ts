import { queryOptions } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import type { Run } from "@/api/types";
import type { MockupInfo, MockupItem, MockupNote } from "./mockups-types";

const INFO_POLL_MS = 1500;

export const mockupListQuery = (workspaceId: string) =>
  queryOptions({
    queryKey: ["mockups-view", "list", workspaceId],
    queryFn: ({ signal }) => apiRequest<MockupItem[]>(`/workspaces/${workspaceId}/mockups`, { signal }),
    refetchInterval: 15_000,
  });

// Polled while a mockup is open: its file's time moves when an agent edits it, and the page reloads by itself.
export const mockupInfoQuery = (mockupId: string) =>
  queryOptions({
    queryKey: ["mockups-view", "info", mockupId],
    queryFn: ({ signal }) => apiRequest<MockupInfo>(`/mockups/${mockupId}/info`, { signal }),
    refetchInterval: INFO_POLL_MS,
    refetchIntervalInBackground: false,
  });

export const runMockupAction = (workspaceId: string, body: { action: "edit" | "implement" | "vary" | "new"; mockupId?: string; change?: string; variant?: string; notes?: Omit<MockupNote, "id">[]; request?: string }) =>
  apiRequest<Run>(`/workspaces/${workspaceId}/mockups/run`, { method: "POST", body });

export const restoreMockupVersion = (mockupId: string, version: number) => apiRequest<MockupInfo>(`/mockups/${mockupId}/restore`, { method: "POST", body: { version } });

export const mockupPageUrl = (mockupId: string, version: number | null, stamp: number) =>
  version ? `/api/mockups/${mockupId}/version/${version}` : `/api/mockups/${mockupId}?t=${Math.round(stamp)}`;
