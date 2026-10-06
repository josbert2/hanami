import { POSITIONS_KEY_PREFIX } from "../knowledge-constants";
import type { CanvasNode, Point } from "../knowledge-types";

const keyFor = (workspaceId: string) => `${POSITIONS_KEY_PREFIX}${workspaceId}`;

export const readSavedPositions = (workspaceId: string): Record<string, Point> => {
  try {
    return JSON.parse(localStorage.getItem(keyFor(workspaceId)) ?? "{}");
  } catch {
    return {};
  }
};

export const savePositions = (workspaceId: string, nodes: CanvasNode[]) => {
  try {
    localStorage.setItem(keyFor(workspaceId), JSON.stringify(Object.fromEntries(nodes.map((node) => [node.id, { x: node.x, y: node.y }]))));
  } catch {}
};

export const forgetPositions = (workspaceId: string) => {
  try {
    localStorage.removeItem(keyFor(workspaceId));
  } catch {}
};
