export interface MockupItem {
  id: string;
  request: string;
  mode: string;
  page?: string;
  createdAt: number;
  updatedAt?: number;
  hasCapture?: boolean;
  // "react": a mockup.tsx rendered by this server's Vite, with hot reload.
  kind?: "html" | "react";
  category?: string;
  workspaceId?: string | null;
  workspaceName?: string | null;
  isThisProject?: boolean;
  archived?: boolean;
}

export interface MockupVersion {
  version: number;
  savedAt: number;
  reason: string;
}

export interface MockupInfo {
  id: string;
  request: string;
  mode: string;
  page: string;
  folder: string;
  category: string;
  createdAt: number;
  updatedAt: number;
  versions: MockupVersion[];
}

/** A note pinned on an element of the mockup, sent with the change. */
export interface MockupNote {
  id: number;
  selector: string;
  text: string;
  frame: string;
  note: string;
}

export interface MockupFrame {
  label: string;
  /** The frame's own elements: one container, or a label and what follows it up to the next label. */
  elements: HTMLElement[];
}

export interface Workspace {
  id: string;
  name: string;
  color?: string;
}

export interface AgentModel {
  id: string;
  label: string;
}

export interface AgentConfig {
  models: AgentModel[];
  efforts: string[];
}

export interface Skill {
  name: string;
  description?: string;
}

export interface MenuOption {
  id: string;
  label: string;
  /** An image shown before the label (a workspace's favicon); hidden when it doesn't load. */
  icon?: string;
  hint?: string;
  meta?: string;
  /** A heading shown above the first option of each group (the options come already sorted by group). */
  group?: string;
}

export interface ChoiceOption {
  value: string;
  label: string;
  hint?: string;
}

export interface Run {
  runId: string;
  workspaceId: string;
  sessionId: string | null;
  state: "working" | "approval" | "finished" | "error" | "stopped";
  // The request's first lines, as the server titles the run.
  title?: string;
  activity?: string;
  startedAt?: number;
  endedAt?: number;
  errorText?: string;
}

/** What Mochi deduced from one line (POST /workspaces/:id/mockups/assist). */
export interface MockupAssist {
  title: string;
  brief: string;
  known: Partial<Record<"mode" | "platform" | "theme" | "density" | "direction" | "tone" | "data", string>>;
  audience: { guess: string | null; options: string[] };
  goal: { guess?: string | null; options: string[] };
  // Whether it can be designed as is (sent from Mochi's panel, it's then created right away), else what to ask.
  ready?: boolean;
  missing?: string | null;
}

/** An image attached to a request: shown as a thumbnail, sent as base64. */
export interface AttachedImage {
  id: string;
  name: string;
  url: string;
  mediaType: string;
  data: string;
}

export interface ImagePayload {
  mediaType: string;
  data: string;
}

/** A Workspaces agent (GET /api/agents): `id` is its subagent_type. */
export interface WorkspaceAgent {
  id: string;
  name: string;
  label?: string;
  description?: string;
}

/** A workspace's design system, read from its project by Mochi (Lens Mockups → Sistema de diseño). */
export interface WorkspaceDesignSystem {
  summary: string;
  fonts: { heading: string; body: string; mono: string };
  colors: Partial<Record<"background" | "surface" | "text" | "muted" | "border" | "accent" | "success" | "warning" | "danger", string>>;
  palette: { name: string; value: string }[];
  radius: Partial<Record<"small" | "medium" | "large", string>>;
  shadows: string;
  components: string[];
  rules: string[];
  sources: string[];
  libraries?: string[];
  updatedAt: number;
}
