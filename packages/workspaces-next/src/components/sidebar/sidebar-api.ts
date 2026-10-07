import { apiRequest } from "@/api/client";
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

export const sendJson = <Result>(path: string, method: WriteMethod, body?: unknown) => apiRequest<Result>(path, { method, body });
