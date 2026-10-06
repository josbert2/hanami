import { KILOBYTE } from "../attachments-constants";

export const formatBytes = (size: number) => {
  if (size < KILOBYTE) return `${size} B`;
  if (size < KILOBYTE * KILOBYTE) return `${Math.round(size / KILOBYTE)} KB`;
  return `${(size / KILOBYTE / KILOBYTE).toFixed(1).replace(".", ",")} MB`;
};
