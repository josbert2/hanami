import type { TransferItem } from "../transfer-types";

export const isTransferItem = (value: unknown): value is TransferItem =>
  typeof value === "object" && value !== null && "id" in value && typeof value.id === "string" && "name" in value && typeof value.name === "string";
