import { queryOptions } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import { sendJson } from "@/components/sidebar/sidebar-api";
import type { CreateKind, KnowledgeData } from "./knowledge-types";

export const knowledgeQueryKey = (workspaceId: string) => ["workspaces", workspaceId, "knowledge"] as const;

export const knowledgeQuery = (workspaceId: string) =>
  queryOptions({
    queryKey: knowledgeQueryKey(workspaceId),
    queryFn: ({ signal }) => apiRequest<KnowledgeData>(`/workspaces/${workspaceId}/knowledge`, { signal }),
    staleTime: 0,
    retry: false,
  });

const filePath = (workspaceId: string, path: string) => `/workspaces/${workspaceId}/knowledge/file?path=${encodeURIComponent(path)}`;

export const knowledgeFileQuery = (workspaceId: string, path: string) =>
  queryOptions({
    queryKey: [...knowledgeQueryKey(workspaceId), "file", path],
    queryFn: ({ signal }) =>
      apiRequest<{ text?: string }>(filePath(workspaceId, path), { signal })
        .then((file) => String(file.text ?? ""))
        .catch((error: unknown) => (error instanceof Error ? error.message : String(error))),
    staleTime: 0,
  });

export interface CreateKnowledgeBody {
  kind: CreateKind;
  scope: string;
  memoryType?: string;
  name: string;
  description: string;
  body: string;
}

export const createKnowledge = (workspaceId: string, body: CreateKnowledgeBody) => sendJson<{ path?: string }>(`/workspaces/${workspaceId}/knowledge`, "POST", body);
export const saveKnowledgeFile = (workspaceId: string, path: string, text: string) => sendJson<unknown>(filePath(workspaceId, path), "PUT", { text });
export const removeKnowledgeFile = (workspaceId: string, path: string) => sendJson<unknown>(filePath(workspaceId, path), "DELETE");
