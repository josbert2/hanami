import { ApiError } from "@/api/client";

type AgentsMethod = "GET" | "POST" | "PATCH" | "DELETE";

interface AgentsRequestOptions {
  method?: AgentsMethod;
  body?: unknown;
  signal?: AbortSignal;
}

// The shared apiRequest has no PATCH, and the agents endpoints save with it.
export const agentsRequest = async <Result>(
  path: string,
  { method = "GET", body, signal }: AgentsRequestOptions = {},
): Promise<Result> => {
  const response = await fetch(`/api${path}`, {
    method,
    signal,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(response.status, data.error ?? `Error ${response.status}`);
  return data;
};
