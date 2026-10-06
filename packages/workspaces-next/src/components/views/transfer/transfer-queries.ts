import { queryOptions } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import { sendJson } from "@/components/sidebar/sidebar-api";
import { TRANSFER_QUERY_KEY } from "./transfer-constants";
import type { TransferData, TransferLan } from "./transfer-types";

export const fetchTransfer = (fresh = false, signal?: AbortSignal) => apiRequest<TransferData>(`/transfer${fresh ? "?fresh" : ""}`, { signal });

export const transferQuery = queryOptions({
  queryKey: TRANSFER_QUERY_KEY,
  queryFn: ({ signal }) => fetchTransfer(false, signal),
  staleTime: 0,
  retry: false,
});

export const scanTransferNetwork = () => sendJson<TransferLan>("/transfer/scan", "POST");
export const renewTransferCode = () => sendJson<TransferData>("/transfer/code", "POST");
export const renameTransferDevice = (key: string, name: string) => sendJson<TransferLan>(`/transfer/devices/${encodeURIComponent(key)}`, "PUT", { name });
export const kickTransferPeer = (peerId: string) => sendJson<unknown>(`/transfer/peers/${peerId}`, "DELETE");
export const removeTransferItem = (itemId: string) => sendJson<unknown>(`/transfer/items/${itemId}`, "DELETE");
export const sendTransferFile = async (file: File, target: string) => {
  const response = await fetch(`/api/transfer/send?name=${encodeURIComponent(file.name)}&size=${file.size}&to=${encodeURIComponent(target)}`, { method: "POST", body: file });
  if (response.ok) return;
  const data: { error?: string } = await response.json().catch(() => ({}));
  throw new Error(data.error ?? "No se pudo mandar");
};
export const openTransferFolder = (itemId?: string) => sendJson<unknown>("/transfer/open", "POST", itemId ? { id: itemId } : {});
