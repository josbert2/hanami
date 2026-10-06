import { ApiError } from "@/api/client";
import type { Workspace } from "@/api/types";

type WriteMethod = "POST" | "PATCH" | "PUT" | "DELETE";

export interface AgentProfile {
  name: string;
  label: string;
  description: string;
  language: string;
  notify: boolean;
  voice: string;
  voiceRate: number;
}

export interface EditableWorkspace extends Workspace {
  model?: string;
  effort?: string;
  access?: string;
  rules?: string[];
  devUrl?: string;
  displayPath?: string;
  agentProfile?: AgentProfile;
}

export type WorkspaceChanges = Partial<Omit<EditableWorkspace, "id">>;

export const sendJson = async <Result>(path: string, method: WriteMethod, body?: unknown): Promise<Result> => {
  const response = await fetch(`/api${path}`, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(response.status, data.error ?? `Error ${response.status}`);
  return data;
};
