export type StudioMode = "variantes" | "estados" | "tamanos";
export type StudioPlatform = "web" | "tablet" | "movil";

export interface PaletteColor {
  name: string;
  value: string;
}

export interface Palette {
  id: string;
  name: string;
  colors: PaletteColor[];
  /** Only the project's tokens: the stylesheet they came from. */
  source?: string;
}

export interface IconSet {
  set: string;
  name: string;
  icons: number;
  styles: string[];
  defaultStyle: string;
}

export interface IconSets {
  sets: IconSet[];
  preferred: { set: string; style: string } | null;
}

export interface StudioReference {
  id: string;
  app: string;
  title: string;
  thumbUrl: string;
}

export interface StudioConfig {
  request: string;
  mode: StudioMode;
  variants: number;
  platform: StudioPlatform;
  palette: { name: string; colors: PaletteColor[] } | null;
  icons: { set: string; style: string } | null;
  skills: string[];
  agent: string;
  references: StudioReference[];
}

/** What the form edits: the palette is picked by id ("" = the project's CSS, found by Claude). */
export interface StudioDraft extends Omit<StudioConfig, "palette"> {
  paletteId: string;
  parentSessionId: string;
}

export interface StudioFrame {
  file: string;
  label: string;
  width: number;
  ready: boolean;
  updatedAt: number | null;
}

export interface Studio {
  id: string;
  workspaceId: string;
  title: string;
  createdAt: number;
  parentSessionId: string | null;
  sessionId: string | null;
  /** Brought in from the /mockup folder: its session starts with the first change. */
  importedFrom?: string;
  config: StudioConfig;
  frames: StudioFrame[];
  favorites: string[];
  brief: string;
  versions: number[];
  rounds: StudioRound[];
  sessions: StudioSession[];
}

export interface StudioSession {
  id: string;
  startedAt: number;
}

export interface StudioRound {
  version: number;
  savedAt: number;
  /** What came right after this version was saved (the round's ask, a restore, a manual save). */
  note: string;
}

export interface StudioViewing {
  /** null = the current frames. */
  version: number | null;
  isComparing: boolean;
}

export interface StudioPin {
  id: string;
  file: string;
  selector: string;
  text: string;
  note: string;
  /** Where it was clicked, in the frame's own pixels. */
  x: number;
  y: number;
}

export interface CanvasView {
  x: number;
  y: number;
  scale: number;
}
