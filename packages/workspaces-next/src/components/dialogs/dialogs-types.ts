export interface BrowseFolder {
  name: string;
  tags: string[];
  isWorkspace: boolean;
}

export interface BrowseListing {
  path: string;
  display: string;
  parent: string;
  home: string;
  isProject?: boolean;
  folders: BrowseFolder[];
}

export interface ProjectSuggestion {
  path: string;
  displayPath: string;
  name: string;
  sessions?: number;
}

export interface PathInspection {
  path: string;
  display: string;
  name: string;
  git: { branch: string } | null;
  stack: string[];
}

export interface LensInfo {
  url: string;
  source: string | null;
  agentName: string;
}

export interface Credential {
  id: string;
  label: string;
  origin: string;
  username: string;
  env?: string;
  source?: string;
  updatedAt: number;
}

export interface AppSettings {
  defaults: { model?: string; effort?: string; access?: string; rules?: string[] };
}

export type InspectState = { kind: "idle" } | { kind: "found"; inspection: PathInspection } | { kind: "error"; message: string };
