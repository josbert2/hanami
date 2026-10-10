import { queryOptions } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import type { VaultDraft, VaultEntry, VaultImportResult } from "./vault-types";

export const vaultQuery = queryOptions({
  queryKey: ["vault"],
  queryFn: ({ signal }) => apiRequest<VaultEntry[]>("/vault", { signal }),
});

export const revealVaultPassword = (id: string) => apiRequest<{ password: string }>(`/vault/${id}/reveal`).then((result) => result.password);
export const saveVaultDraft = (draft: VaultDraft) => apiRequest<VaultEntry>("/vault", { method: "POST", body: draft });
export const deleteVaultEntry = (id: string) => apiRequest<{ ok: boolean }>(`/vault/${id}`, { method: "DELETE" });
export const importVaultCsv = (csv: string) => apiRequest<VaultImportResult>("/vault/import", { method: "POST", body: { csv } });
