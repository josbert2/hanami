import type { Session } from "@/api/types";

export type PaletteIconName = "chat" | "folder" | "bolt" | "you" | "claude" | "book";

export interface PaletteAction {
  label: string;
  hint?: string;
  run: () => void;
  // A section of the app ("Ir a"): listed apart, first when the search names it.
  isSection?: boolean;
}

export interface PaletteGroupRow {
  kind: "group";
  label: string;
  isPending?: boolean;
}

export interface PaletteOptionRow extends PaletteAction {
  kind: "option";
  key: string;
  icon: PaletteIconName;
  // Session rows: the workspace's own icon in the box, its name under the title and the time on the right.
  workspaceId?: string;
  sub?: string;
  meta?: string;
  // The preview on the right: which session it shows (and, for a hit inside it, the message).
  sessionId?: string;
  messageId?: string;
  at?: number;
}

export type PaletteRow = PaletteGroupRow | PaletteOptionRow;

export interface PaletteSession extends Session {
  workspaceId: string;
}

export interface ConversationMatch {
  workspaceId: string;
  sessionId: string;
  messageId: string;
  role: string;
  snippet: string;
  at: number;
}
