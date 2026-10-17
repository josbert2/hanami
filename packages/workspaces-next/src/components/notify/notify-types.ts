export type NotifyKind = "finished" | "approval" | "question" | "error" | "info" | "mentor";

export interface NotifyAction {
  label: string;
  tone?: "primary" | "warn";
  run: () => void;
}

export interface NotifyOptions {
  id?: string;
  kind: NotifyKind;
  title: string;
  /** HTML, as in the legacy: callers escape what they interpolate. */
  body?: string;
  persistent?: boolean;
  actions?: NotifyAction[];
  onOpen?: () => void;
  keys?: boolean;
  /** The workspace it is about: the toast wears its Mochi (color, accessories) and its color. */
  workspaceId?: string;
}

export interface ShownNotice {
  id: string;
  renderKey: number;
  kind: NotifyKind;
  title: string;
  body: string;
  actions: NotifyAction[];
  keys: boolean;
  isLeaving: boolean;
  workspaceId?: string;
}

export interface NotificationPreferences {
  finished: boolean;
  approval: boolean;
  question: boolean;
  sounds: boolean;
  onlyWhenHidden: boolean;
  desktop?: boolean;
}

export interface RichPermission {
  id: string;
  runId: string;
  workspaceId: string;
  sessionId: string | null;
  toolName: string;
  summary: string;
  command: string;
  question: string;
  // The tool brought permission suggestions, so «Permitir siempre» can save them (the server sends it).
  canAlwaysAllow: boolean;
}

export interface RunLike {
  runId: string;
  workspaceId: string;
  sessionId: string | null;
}

export interface AgentVoice {
  voice: string;
  voiceRate: number;
  language: string;
}
