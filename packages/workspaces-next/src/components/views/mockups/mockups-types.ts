export interface MockupItem {
  id: string;
  request: string;
  mode: string;
  page?: string;
  createdAt: number;
  updatedAt?: number;
  hasCapture?: boolean;
  category?: string;
  workspaceId?: string | null;
  workspaceName?: string | null;
  isThisProject?: boolean;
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
