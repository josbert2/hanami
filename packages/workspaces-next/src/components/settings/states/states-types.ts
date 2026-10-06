export interface MochiChoice {
  anim?: string;
  color?: string;
}

// Everything Ajustes → Estados edits, the JSON maps of the appearance prefs already parsed.
export interface StateSettings {
  stateUnify: string;
  statePalette: string;
  stateColors: Record<string, string>;
  stateLoaders: Record<string, string>;
  stateMochi: Record<string, MochiChoice>;
  loader: string;
  loaderColor: string;
  stateTemplate?: string;
}

export interface StatePalette {
  id: string;
  label: string;
  hint?: string;
  colors: Record<string, string>;
}

export interface StateTemplate {
  id: string;
  label: string;
  hint: string;
  palette?: string;
  colors?: Record<string, string>;
  loader: string;
  loaderColor: string;
  loaders?: Record<string, string>;
  mochi?: Record<string, MochiChoice>;
}

export interface SavedPalette {
  id: string;
  name: string;
  colors: Record<string, string>;
}

export interface SavedTemplate {
  id: string;
  name: string;
  settings: StateSettings;
}

export interface TemplateEntry {
  id: string;
  label: string;
  hint: string;
  settings: StateSettings;
  isMine?: boolean;
}

export interface TemplateStatus {
  template: TemplateEntry;
  isModified: boolean;
}

export type StudioTab = "templates" | "palette" | "states" | "loaders" | "mochi";

export interface LoaderPaint {
  color?: string;
  colorPreset?: string;
}
