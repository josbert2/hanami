import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { workspacesQuery } from "@/api/queries";
import { useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { readStoredText } from "@/utils/read-stored-text";
import { KnowledgeCanvas } from "./knowledge-canvas";
import { ADD_MENU, PLURAL, SINGULAR } from "./knowledge-constants";
import { KnowledgeDrawer } from "./knowledge-drawer";
import { PlusIcon } from "./knowledge-icons";
import { KnowledgePicker } from "./knowledge-picker";
import { knowledgeQuery } from "./knowledge-queries";
import type { CanvasTool, CreateKind, DrawerState, KnowledgeData } from "./knowledge-types";
import { forgetPositions } from "./utils/saved-positions";
import { nodeIdForPath } from "./utils/resolve-node";

const CLOSED: DrawerState = { mode: "closed" };

const subtitleOf = (data: KnowledgeData) =>
  data.groups
    .filter((group) => group.total)
    .map((group) => `${group.total} ${group.total === 1 ? SINGULAR[group.id] : PLURAL[group.id]}`)
    .join(" · ") || "Este workspace todavía no tiene contexto propio.";

const isCreateKind = (value: string | undefined): value is CreateKind => ADD_MENU.some((entry) => entry.kind === value);

// Contexto: a canvas of everything Claude reads in a workspace (CLAUDE.md, memory, skills, commands, subagents, MCP
// apps, hooks). Card positions are remembered per workspace.
export const KnowledgeView = () => {
  const queryClient = useQueryClient();
  const currentWorkspaceId = useCurrentWorkspaceId() ?? readStoredText("lens-ws-current");
  const workspaces = useQuery(workspacesQuery).data ?? [];
  const [pickedWorkspaceId, setPickedWorkspaceId] = useState<string | null>(null);
  const workspaceId = pickedWorkspaceId ?? (workspaces.some((workspace) => workspace.id === currentWorkspaceId) ? currentWorkspaceId : workspaces[0]?.id) ?? null;
  const knowledge = useQuery({ ...knowledgeQuery(workspaceId ?? ""), enabled: Boolean(workspaceId), placeholderData: (previous) => previous });
  const data = knowledge.data ?? null;
  const [tool, setTool] = useState<CanvasTool>("select");
  const [locked, setLocked] = useState<boolean | null>(null);
  const [drawer, setDrawer] = useState<DrawerState>(CLOSED);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [isAddMenuOpen, setIsAddMenuOpen] = useState(false);

  const openNode = (nodeId: string) => {
    setDrawer({ mode: "node", nodeId, isEditing: false });
    setSelectedNodeId(nodeId);
  };
  const hideDrawer = () => setDrawer(CLOSED);
  const closeDrawer = () => {
    setDrawer(CLOSED);
    setSelectedNodeId(null);
  };
  // Like the legacy show(): load again, lay out from scratch, and open the card for a file just written.
  const reload = async (focusPath?: string) => {
    if (!workspaceId) return;
    closeDrawer();
    const fresh = await queryClient.fetchQuery({ ...knowledgeQuery(workspaceId), staleTime: 0 }).catch(() => null);
    const focusedId = fresh && focusPath ? nodeIdForPath(fresh, focusPath) : null;
    if (focusedId) openNode(focusedId);
  };
  const openCreate = (kind: CreateKind) => {
    setIsAddMenuOpen(false);
    setDrawer({ mode: "create", kind });
  };

  return (
    <section
      className="knowledge"
      id="knowledge"
      onClick={(event) => {
        if (!(event.target instanceof Element)) return;
        const add = event.target.closest<HTMLElement>("[data-kadd]")?.dataset.kadd;
        if (isCreateKind(add)) return openCreate(add);
        if (!event.target.closest(".kadd-wrap")) setIsAddMenuOpen(false);
      }}
    >
      <header className="knowledge-head">
        <div>
          <h1 id="knowledge-title">{data ? `Contexto · ${data.workspace.name}` : "Contexto"}</h1>
          <p id="knowledge-sub">{data ? subtitleOf(data) : "Lo que Claude lee en este workspace"}</p>
        </div>
        <div className="knowledge-actions">
          <div className="kadd-wrap">
            <button type="button" className="kadd-button" id="kadd-button" aria-haspopup="menu" aria-expanded={isAddMenuOpen} onClick={() => setIsAddMenuOpen((isOpen) => !isOpen)}>
              <PlusIcon sizePx={14} />
              Agregar
            </button>
            <div className="kadd-menu" id="kadd-menu" role="menu" hidden={!isAddMenuOpen}>
              {ADD_MENU.map((entry) => (
                <button key={entry.kind} type="button" role="menuitem" data-kadd={entry.kind}>
                  <strong>{entry.label}</strong>
                  <span>{entry.description}</span>
                </button>
              ))}
            </div>
          </div>
          <label className="select knowledge-pick">
            <span className="visually-hidden">Workspace</span>
            <KnowledgePicker
              id="knowledge-workspace"
              title="Workspace"
              options={workspaces.map((workspace) => ({ id: workspace.id, label: workspace.name }))}
              value={workspaceId ?? ""}
              onChange={(nextId) => {
                closeDrawer();
                setPickedWorkspaceId(nextId);
              }}
            />
          </label>
        </div>
      </header>
      <KnowledgeCanvas
        key={`${data?.workspace.id ?? ""}:${knowledge.dataUpdatedAt}`}
        data={data}
        tool={tool}
        locked={locked}
        selectedNodeId={selectedNodeId}
        onTool={setTool}
        onToggleLock={() => setLocked((isLocked) => !isLocked)}
        onReset={() => {
          if (!workspaceId) return;
          forgetPositions(workspaceId);
          void reload();
        }}
        onOpenNode={openNode}
        drawer={<KnowledgeDrawer data={data} drawer={drawer} onClose={closeDrawer} onHide={hideDrawer} onEdit={(isEditing) => drawer.mode === "node" && setDrawer({ ...drawer, isEditing })} onReload={reload} />}
      />
    </section>
  );
};
