export interface DeviceOption {
  name: string;
  group: string;
  width: number;
  height: number;
  deviceScaleFactor: number;
}

export interface NetworkPreset {
  key: string;
  label: string;
}

export interface Viewport {
  device: string;
  width: number;
  height: number;
  deviceScaleFactor: number;
  isLandscape: boolean;
}

export interface ConsoleEntry {
  id: number;
  level: string;
  text: string;
  source: string;
}

export interface NetworkEntry {
  id: number;
  method: string;
  url: string;
  resourceType: string;
  status?: number;
  size?: number;
  duration?: number;
  failure?: string;
}

export interface BoxModel {
  margin: Array<number>;
  border: Array<number>;
  padding: Array<number>;
  width: number;
  height: number;
}

export interface ElementRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface PickedElement {
  nodeId: number;
  styles: Record<string, string>;
  box?: BoxModel;
  selector: string;
  label?: string;
  component: string | null;
  components?: Array<string>;
  tag: string;
  text: string;
  width: number;
  height: number;
  rect?: ElementRect;
}

export interface TreeNode {
  id: number;
  label: string;
  component: string | null;
  text: string;
  children: Array<TreeNode>;
}

export interface OverflowReport {
  viewportWidth: number;
  scrollWidth: number;
  offenders: Array<PickedElement & { overflowPx: number }>;
}

export interface ClaudeAgent {
  name: string;
  isAlive: boolean;
}

export interface Notice {
  id: number;
  level: "info" | "error";
  text: string;
}

// draft → sending → pending (in Agentation) → acknowledged → resolved, or error when it could not be sent.
export type QueueState = "draft" | "sending" | "pending" | "acknowledged" | "resolved" | "dismissed" | "error";

export interface QueuedAnnotation {
  id: number;
  number: number;
  comment: string;
  element: PickedElement | null;
  cssChanges: string;
  state: QueueState;
  annotationId?: string;
  sessionId?: string;
}

export type LabMode = "navigate" | "inspect" | "annotate";
export type InspectorTab = "styles" | "box" | "tree" | "console" | "network";
