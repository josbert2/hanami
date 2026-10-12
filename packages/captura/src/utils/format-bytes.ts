import { BYTES_PER_GB } from "@/constants";

export const formatBytes = (bytes: number) => {
  if (bytes >= BYTES_PER_GB) return `${(bytes / BYTES_PER_GB).toFixed(1).replace(".", ",")} GB`;
  return `${Math.round(bytes / (1024 * 1024))} MB`;
};
