import { type DragEvent, useRef } from "react";
import { ARCHIVED_GROUP, PINNED_GROUP, UNGROUPED_GROUP } from "@/constants";
import type { WorkspaceChanges } from "./sidebar-api";
import { useSaveWorkspaceField } from "./use-save-workspace-field";

const DRAG_TYPE = "application/x-lens-workspace";
const ZONES = ".workspace-list, .sidebar-bottom-groups, .sidebar-archived";

// The category under the pointer: its header, or the header above the row you're over.
const headerAt = (target: EventTarget | null) => {
  if (!(target instanceof Element)) return null;
  const header = target.closest<HTMLElement>(".group-header[data-group-toggle]");
  if (header) return header;
  let node: Element | null = target;
  while (node?.parentElement && !node.parentElement.matches(ZONES)) node = node.parentElement;
  for (let sibling: Element | null = node; sibling; sibling = sibling.previousElementSibling) if (sibling instanceof HTMLElement && sibling.matches(".group-header[data-group-toggle]")) return sibling;
  return null;
};

// What dropping on each category means: Fijados pins it, Archivados archives it, any other moves it there.
const changesFor = (group: string): WorkspaceChanges => (group === PINNED_GROUP ? { pinned: true, archived: false } : group === ARCHIVED_GROUP ? { archived: true, pinned: false } : { group, pinned: false, archived: false });

// Drag a workspace onto a category (its header or any of its rows) to move it there; the target header lights up.
export const useWorkspaceDrop = () => {
  const { mutate: saveField } = useSaveWorkspaceField();
  const lit = useRef<HTMLElement | null>(null);
  const light = (header: HTMLElement | null) => {
    if (lit.current === header) return;
    lit.current?.removeAttribute("data-drop");
    header?.setAttribute("data-drop", "");
    lit.current = header;
  };

  const onDragStart = (event: DragEvent<HTMLElement>) => {
    const row = event.target instanceof Element ? event.target.closest<HTMLElement>(".workspace-row[data-workspace]") : null;
    if (!row?.dataset.workspace) return;
    event.dataTransfer.setData(DRAG_TYPE, row.dataset.workspace);
    event.dataTransfer.effectAllowed = "move";
  };
  const onDragOver = (event: DragEvent<HTMLElement>) => {
    if (!event.dataTransfer.types.includes(DRAG_TYPE)) return;
    const header = headerAt(event.target);
    light(header?.dataset.groupToggle === UNGROUPED_GROUP ? null : header);
    if (!lit.current) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  };
  const onDragLeave = (event: DragEvent<HTMLElement>) => {
    if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) light(null);
  };
  const onDrop = (event: DragEvent<HTMLElement>) => {
    const workspaceId = event.dataTransfer.getData(DRAG_TYPE);
    const group = lit.current?.dataset.groupToggle;
    light(null);
    if (!workspaceId || !group) return;
    event.preventDefault();
    saveField({ workspaceId, changes: changesFor(group) });
  };
  const onDragEnd = () => light(null);

  return { onDragStart, onDragOver, onDragLeave, onDrop, onDragEnd };
};
