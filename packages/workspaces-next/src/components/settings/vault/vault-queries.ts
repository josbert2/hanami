import { queryOptions } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import type { PairCode, VaultDraft, VaultEntry, VaultImportResult, VaultSecurity } from "./vault-types";

export const vaultQuery = queryOptions({
  queryKey: ["vault"],
  queryFn: ({ signal }) => apiRequest<VaultEntry[]>("/vault", { signal }),
});

export const revealVaultPassword = (id: string) => apiRequest<{ password: string }>(`/vault/${id}/reveal`).then((result) => result.password);
export const saveVaultDraft = (draft: VaultDraft) => apiRequest<VaultEntry>("/vault", { method: "POST", body: draft });
export const deleteVaultEntry = (id: string) => apiRequest<{ ok: boolean }>(`/vault/${id}`, { method: "DELETE" });
export const importVaultCsv = (csv: string) => apiRequest<VaultImportResult>("/vault/import", { method: "POST", body: { csv } });

export const vaultSecurityQuery = queryOptions({
  queryKey: ["vault", "security"],
  queryFn: ({ signal }) => apiRequest<VaultSecurity>("/vault/security", { signal }),
});

export const unlockVault = (pin: string) => apiRequest<VaultSecurity>("/vault/security/unlock", { method: "POST", body: { pin } });
export const lockVault = () => apiRequest<VaultSecurity>("/vault/security/lock", { method: "POST" });
export const setVaultPin = (currentPin: string, newPin: string) => apiRequest<VaultSecurity>("/vault/security/pin", { method: "POST", body: { currentPin, newPin } });
export const newPairCode = () => apiRequest<PairCode>("/vault/security/pair-code", { method: "POST" });
export const unlinkExtension = (id: string) => apiRequest<{ ok: boolean }>(`/vault/security/extensions/${id}`, { method: "DELETE" });
