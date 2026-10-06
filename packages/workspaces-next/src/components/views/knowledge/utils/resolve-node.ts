import type { KnowledgeData, KnowledgeItem } from "../knowledge-types";

export type ResolvedNode = { type: "workspace" } | { type: "group"; groupId: string } | { type: "item"; item: KnowledgeItem };

// Card ids are "workspace", a group id, "<group>:<index>" or "<group>:more" (see layoutNodes).
export const resolveNode = (data: KnowledgeData, nodeId: string): ResolvedNode | null => {
  if (nodeId === "workspace") return { type: "workspace" };
  const [groupId = "", position] = nodeId.split(":");
  const group = data.groups.find((candidate) => candidate.id === groupId);
  if (!group) return null;
  if (position === undefined || position === "more") return { type: "group", groupId };
  const item = group.items[Number(position)];
  return item ? { type: "item", item } : null;
};

export const nodeIdForPath = (data: KnowledgeData, path: string) => {
  for (const group of data.groups) {
    const index = group.items.findIndex((item) => item.path === path);
    if (group.total && index >= 0) return `${group.id}:${index}`;
  }
  return null;
};
