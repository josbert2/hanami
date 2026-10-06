import type { TransferData, TransferItem } from "../transfer-types";

export const patchTransferItem = (data: TransferData, item: TransferItem): TransferData => {
  const isKnown = data.items.some((entry) => entry.id === item.id);
  return { ...data, items: isKnown ? data.items.map((entry) => (entry.id === item.id ? item : entry)) : [item, ...data.items] };
};
