import { queryOptions } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import type { EnvEntry, EnvsStatus, FoundEnv, RestoreResult } from "./envs-types";

export const envsQuery = queryOptions({
  queryKey: ["vault", "envs"],
  queryFn: ({ signal }) => apiRequest<EnvsStatus>("/vault/envs", { signal }),
});

export const scanEnvs = (workspaceId: string) => apiRequest<FoundEnv[]>(`/vault/envs/scan?workspaceId=${encodeURIComponent(workspaceId)}`);
export const setEnvsPassphrase = (passphrase: string) => apiRequest<EnvsStatus>("/vault/envs/passphrase", { method: "POST", body: { passphrase } });
export const forgetEnvsKey = () => apiRequest<EnvsStatus>("/vault/envs/forget", { method: "POST" });
export const saveWorkspaceEnv = (workspaceId: string, path: string) => apiRequest<EnvEntry>("/vault/envs", { method: "POST", body: { workspaceId, path } });
export const saveEnvFile = (file: { workspaceId: string | null; name: string; mime: string; data: string }) => apiRequest<EnvEntry>("/vault/envs/files", { method: "POST", body: file });
export const revealEnv = (id: string) => apiRequest<{ content: string }>(`/vault/envs/${id}/reveal`).then((result) => result.content);
export const restoreEnv = (id: string) => apiRequest<RestoreResult>(`/vault/envs/${id}/restore`, { method: "POST" });
export const deleteEnv = (id: string) => apiRequest<{ ok: boolean }>(`/vault/envs/${id}`, { method: "DELETE" });
