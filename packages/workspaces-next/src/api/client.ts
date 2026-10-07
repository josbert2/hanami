import { log } from "@/utils/log";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

interface ApiRequestOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
}

export const apiRequest = async <Result>(path: string, { method = "GET", body, signal }: ApiRequestOptions = {}): Promise<Result> => {
  const response = await fetch(`/api${path}`, {
    method,
    signal,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = data.error ?? `Error ${response.status}`;
    log("warn", "api", `${method} ${path} → ${response.status}`, { error: message });
    throw new ApiError(response.status, message);
  }
  return data;
};
