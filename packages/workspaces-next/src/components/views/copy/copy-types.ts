export type StatusTone = "wait" | "ok" | "bad";
export type PortDestination = "board" | "send";

export interface GrabStatus {
  ok: boolean;
  url?: string;
  reason?: string;
}

export interface GrabSection {
  name: string;
  index?: boolean | string;
  viva?: boolean;
  cover?: string;
  motion?: boolean;
}

export interface GrabProject {
  name: string;
  sections: GrabSection[];
}

export interface PortRequest {
  workspaceId: string;
  project: string;
  section: string;
  note: string;
  send: boolean;
}

export interface PortResult {
  started?: boolean;
  tokens?: string;
}

export interface PortableSection {
  key: string;
  project: GrabProject;
  section: GrabSection;
}
