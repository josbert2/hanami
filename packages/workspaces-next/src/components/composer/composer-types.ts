import type { ReactNode } from "react";

export interface ComposerOption {
  id: string;
  label: string;
}

export interface ComposerConfig {
  models: ComposerOption[];
  efforts: string[];
  access: ComposerOption[];
}

export interface ComposerWorkspace {
  id: string;
  name: string;
  model?: string;
  effort?: string;
  access?: string;
  mode?: string;
  archivedSessions?: string[];
  git?: { branch?: string; dirtyFiles?: number } | null;
  tareas?: { on: boolean; space: string };
}

export type ComposerSettingKey = "model" | "effort" | "access" | "mode";
export type WorkspaceSettingKey = Exclude<ComposerSettingKey, "mode">;

export interface ComposerSettings {
  model: string;
  effort: string;
  access: string;
  mode: string;
  /** Set when «Automático» picked the mode, so the thread can say so. */
  autoMode?: boolean;
}

export interface AgentAvatarSpec {
  color?: string;
  shape?: string;
  emotion?: string;
}

export interface AgentTriggers {
  always?: boolean;
  images?: boolean;
  pdfs?: boolean;
  keywords?: string[];
}

export interface LibraryAgent {
  id: string;
  name: string;
  label?: string;
  description?: string;
  scope?: string;
  workspaceIds?: string[];
  avatar?: AgentAvatarSpec;
  triggers?: AgentTriggers;
}

export interface SlashCommand {
  name: string;
  description?: string;
  source: string;
}

export interface MentionResults {
  apps: { name: string; scope?: string }[];
  files: string[];
}

export type MenuKind = "at" | "slash";
export type MenuIcon = "attach" | "app" | "file" | "command" | "skill";

export interface MenuRow {
  kind: "command" | "agent" | "bot" | "attach" | "app" | "file";
  name: string;
  insert?: string;
  description?: string;
  tag?: string;
  icon?: MenuIcon;
  avatar?: AgentAvatarSpec;
  // Bots: su mascota sobre su color.
  image?: string;
  color?: string;
  /** A design collection (/dashboard-ui…): its name lights up in colours. */
  coleccion?: boolean;
  /** Lo que se buscó, para resaltarlo en el nombre y la descripción. */
  terms?: string[];
  /** Título de sección que va arriba de esta fila (Recientes / Todos). */
  section?: string;
}

export interface MenuToken {
  kind: MenuKind;
  query: string;
}

export type UploadStatus = "uploading" | "reading" | "ready" | "error";

export interface FileAttachment {
  kind: "file";
  id: string;
  name: string;
  mediaType: string;
  isImage: boolean;
  url: string;
  data: string | null;
  progress: number;
  status: UploadStatus;
  path: string | null;
  source: string | null;
}

export interface PasteAttachment {
  kind: "paste";
  id: string;
  text: string;
  lines: number;
  status: "ready";
}

export interface QuoteSource {
  label: string;
  fence: string;
}

export interface QuoteAttachment {
  kind: "quote";
  id: string;
  text: string;
  source: QuoteSource | null;
  status: "ready";
}

export interface AttachedReference {
  id: number;
  app: string;
  title: string;
  thumbUrl: string;
  path?: string;
}

export interface ReferenceAttachment {
  kind: "reference";
  id: string;
  reference: AttachedReference;
  status: "ready";
}

export type ComposerAttachment = FileAttachment | PasteAttachment | QuoteAttachment | ReferenceAttachment;

export interface SentImage {
  mediaType: string;
  data: string;
}

// What Enter does while Claude works: queue the message for when the run ends, or stop the run and send it now.
export type BusySendMode = "queue" | "now" | "steer";

export interface QueueItem {
  id: string;
  workspaceId: string;
  text: string;
  images: SentImage[];
  model: string;
  effort: string;
  access: string;
  mode?: string;
  autoMode?: boolean;
}

export interface StashedDraft {
  id: string;
  text: string;
  attachments: ComposerAttachment[];
  workspaceId: string;
  at: number;
}

export interface ContextUsage {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
  model?: string;
  contextWindow?: number;
  costUsd?: number;
}

export interface MessageRequest {
  text: string;
  images: SentImage[];
  sessionId: string | null;
  model: string;
  effort: string;
  access: string;
  mode?: string;
  autoMode?: boolean;
}

export interface SentRun {
  runId: string;
  workspaceId: string;
  sessionId: string | null;
  state: "working" | "approval" | "finished" | "error" | "stopped";
  title?: string;
}

export interface ComposerNotice {
  id: string;
  icon: "offline" | "agentation" | "archived" | "compact" | "bot";
  title: string;
  text: string;
  action?: string;
  secondaryAction?: string;
  dismiss?: boolean;
}

export interface PickerDetail {
  icon?: ReactNode;
  description?: string;
  meter?: number;
  menuIcon?: boolean;
  badge?: string;
}

export interface DroppedFiles {
  files: File[];
  sources: Map<File, string>;
  links: string[];
}
