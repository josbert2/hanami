import { COLUMN_X_PX, GROUP_GAP_PX, NODE_HEIGHT_PX, ROW_GAP_PX } from "../knowledge-constants";
import type { CanvasEdge, CanvasNode, KnowledgeData, Point } from "../knowledge-types";

// Columns: workspace → groups → items, each group centered on its own items. Saved positions win.
export const layoutNodes = (data: KnowledgeData, saved: Record<string, Point>) => {
  const nodes: CanvasNode[] = [];
  const edges: CanvasEdge[] = [];
  const groupNodes: CanvasNode[] = [];
  const [workspaceX, groupX, itemX] = COLUMN_X_PX;
  const rowStep = NODE_HEIGHT_PX + ROW_GAP_PX;
  let y = 0;
  for (const group of data.groups) {
    if (!group.total) continue;
    const items: CanvasNode[] = group.items.map((item, index) => ({ id: `${group.id}:${index}`, type: "item", groupId: group.id, item, x: itemX, y: y + index * rowStep }));
    if (group.total > group.items.length) items.push({ id: `${group.id}:more`, type: "more", groupId: group.id, count: group.total - group.items.length, x: itemX, y: y + items.length * rowStep });
    const blockHeight = items.length * rowStep - ROW_GAP_PX;
    const groupNode: CanvasNode = { id: group.id, type: "group", group, x: groupX, y: y + blockHeight / 2 - NODE_HEIGHT_PX / 2 };
    groupNodes.push(groupNode);
    nodes.push(groupNode, ...items);
    for (const item of items) edges.push({ from: groupNode.id, to: item.id });
    y += blockHeight + GROUP_GAP_PX;
  }
  const firstGroup = groupNodes[0];
  const lastGroup = groupNodes.at(-1);
  const middle = firstGroup && lastGroup ? (firstGroup.y + lastGroup.y) / 2 : 0;
  nodes.unshift({ id: "workspace", type: "workspace", x: workspaceX, y: middle });
  for (const groupNode of groupNodes) if (groupNode.type === "group") edges.push({ from: "workspace", to: groupNode.id, label: String(groupNode.group.total), isDashed: true });
  return { nodes: nodes.map((node) => ({ ...node, ...saved[node.id] })), edges };
};
