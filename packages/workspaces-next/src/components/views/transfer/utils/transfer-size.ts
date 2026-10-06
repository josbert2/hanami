import { TRANSFER_BYTE_UNITS, TRANSFER_BYTES_PER_UNIT } from "../transfer-constants";

export const transferSize = (bytes: number) => {
  if (!bytes) return "0 B";
  const index = Math.min(TRANSFER_BYTE_UNITS.length - 1, Math.floor(Math.log(bytes) / Math.log(TRANSFER_BYTES_PER_UNIT)));
  return `${(bytes / TRANSFER_BYTES_PER_UNIT ** index).toFixed(index ? 1 : 0)} ${TRANSFER_BYTE_UNITS[index]}`;
};
