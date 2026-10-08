export type PaletteId = "pastel" | "vivo" | "noche";
export type EdgeSide = "left" | "right";
export type SortMode = "manual" | "recent";
export type DeckState = "collapsed" | "fanned" | "expanded";

export interface NoteSentTo {
  label: string;
  workspaceId: string;
  sessionId: string | null;
  at: number;
}

// An image attached to a note: uploaded to Workspaces (like a composer attachment), shown from /api/attachments.
export interface NoteImage {
  name: string;
  path: string;
}

export interface EdgeNote {
  id: string;
  title: string;
  body: string;
  color: number;
  pinned: boolean;
  createdAt?: number;
  updatedAt?: number;
  seenAt?: number;
  status?: "working" | null;
  workingAt?: number | null;
  sentTo?: NoteSentTo | null;
  images?: NoteImage[];
}

export interface DoneNote extends EdgeNote {
  completedAt: number;
}

export interface EdgeSettings {
  enabled: boolean;
  side: EdgeSide;
  palette: PaletteId;
  compact: boolean;
}

export interface DeckMetrics {
  tabWidth: number;
  tabHeight: number;
  gap: number;
  cardHeight: number;
}

export interface EdgeToast {
  text: string;
  undo: (() => void) | null;
}

export type NoteChanges = Partial<Omit<EdgeNote, "id">>;

export interface DeckBridge {
  animateReorder: (mutate: () => void) => void;
  applyHoverAnchor: (index: number | null) => void;
}
