import type { Run, Workspace } from "@/api/types";

export type OfficeStatus = "working" | "approval" | "question" | "finished" | "error" | "idle";
export type OfficeMode = "mapa" | "salas";
export type LayoutStep = "theme" | "layout";

export interface WorkspaceStatus {
  status: OfficeStatus;
  run: Run | null;
  text: string;
  hasHelper?: boolean;
}

export interface FeedEntry {
  id: number;
  workspaceName: string;
  text: string;
  color: string;
  at: number;
}

export interface OfficeWorkspace extends Workspace {
  mochiEmote?: string;
}

export interface Point {
  x: number;
  y: number;
}

export interface SalasRoom extends Point {
  workspace: OfficeWorkspace;
}

export interface SalasArea extends Point {
  w: number;
  h: number;
}

export interface SalasPlan {
  rooms: SalasRoom[];
  ocio: SalasArea;
  me: Point;
  width: number;
  height: number;
}

export interface WanderSpot extends Point {
  mood: "idle" | "sleeping";
}

export interface WanderTarget extends WanderSpot {
  until: number;
}

export interface WalkState extends Point {
  walkMs: number;
  arriveAt: number;
  facesLeft: boolean;
}

export type SalasPiece = string | [string, number] | [string, number, number] | null;

export interface SalasTheme {
  label: string;
  colors: Record<"plankA" | "plankB" | "plankLine" | "wall" | "wallTop" | "base", string>;
  pieces: Record<string, SalasPiece>;
}

export interface FloorPattern {
  kind: "check" | "diamond";
  a: string;
  b: string;
}

export interface MapTheme {
  label: string;
  colors: Partial<Record<string, string>>;
  floors: FloorPattern[] | null;
  sprites: Partial<Record<string, string>>;
}

export interface OfficeLayoutOption {
  id: "hibrido" | "abierto" | "privado";
  label: string;
  hint: string;
}

export interface DecorItem {
  id: string;
  file: string;
  x: number;
  y: number;
}

export interface CatalogEntry {
  file: string;
  name: string;
  kind?: string;
  w: number;
  h: number;
}

export interface DecorInfo {
  picked: string | null;
  count: number;
  hasSelection: boolean;
}
