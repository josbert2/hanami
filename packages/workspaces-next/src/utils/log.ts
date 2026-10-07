interface LogDetails {
  [key: string]: unknown;
}

export const log = (level: "info" | "warn", scope: string, message: string, details?: LogDetails) =>
  console[level](`[ws:${scope}] ${message}`, details ?? "");
