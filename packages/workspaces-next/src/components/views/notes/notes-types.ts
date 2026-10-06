export type NotesTab = "active" | "working" | "done" | "pinned";
export type NoteAction = "send" | "complete" | "working" | "pin" | "remove" | "restore" | "forget";

export interface NotesTabEntry {
  id: NotesTab;
  label: string;
}

export interface SendSession {
  sessionId: string;
  title: string;
  lastModified: number;
  isBusy: boolean;
}

export interface SendTarget {
  workspaceId: string;
  workspaceName: string;
  color: string;
  lastActivity: number;
  sessions: SendSession[];
}

export interface SendRequest {
  workspaceId: string;
  sessionId: string | null;
  text: string;
}

export interface WorkspaceWithModel {
  id: string;
  name: string;
  color: string;
  lastActivity?: number;
  model?: string;
  effort?: string;
  access?: string;
}
