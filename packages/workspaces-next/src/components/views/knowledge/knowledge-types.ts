export type CreateKind = "skill" | "command" | "agent" | "rule" | "memory";
export type CanvasTool = "select" | "hand";

export interface KnowledgeItem {
  kind: string;
  scope: string;
  title: string;
  subtitle?: string;
  path?: string;
  lines?: number;
  tokens?: number;
  count?: number;
}

export interface KnowledgeGroup {
  id: string;
  title: string;
  subtitle: string;
  items: KnowledgeItem[];
  total: number;
  tokens: number;
}

export interface KnowledgeData {
  workspace: { id: string; name: string; path: string; color: string };
  groups: KnowledgeGroup[];
}

export interface Point {
  x: number;
  y: number;
}

export interface CanvasView extends Point {
  zoom: number;
}

export type CanvasNode =
  | { id: string; type: "workspace"; x: number; y: number }
  | { id: string; type: "group"; group: KnowledgeGroup; x: number; y: number }
  | { id: string; type: "item"; groupId: string; item: KnowledgeItem; x: number; y: number }
  | { id: string; type: "more"; groupId: string; count: number; x: number; y: number };

export interface CanvasEdge {
  from: string;
  to: string;
  label?: string;
  isDashed?: boolean;
}

export interface MoveStep {
  id: string;
  from: Point;
  to: Point;
}

export interface CanvasSize {
  width: number;
  height: number;
}

export interface NodeBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export type DrawerState = { mode: "closed" } | { mode: "node"; nodeId: string; isEditing: boolean } | { mode: "create"; kind: CreateKind };
