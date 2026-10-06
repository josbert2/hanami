import { memo } from "react";
import { GROUP_KIND, KIND_ICON } from "./knowledge-constants";
import { NodeIcon } from "./knowledge-icons";
import type { CanvasNode, KnowledgeData } from "./knowledge-types";
import { compactTokens } from "./utils/compact-tokens";

interface KnowledgeNodeProps {
  node: CanvasNode;
  workspace: KnowledgeData["workspace"];
  alwaysTokens: number;
  isSelected: boolean;
}

const itemMeta = (node: Extract<CanvasNode, { type: "item" }>) => {
  const item = node.item;
  if (item.tokens) return `≈ ${compactTokens(item.tokens)} tokens · ${item.lines} líneas`;
  if (item.count) return `${item.count} script${item.count === 1 ? "" : "s"}`;
  return item.kind === "app" ? "MCP" : "";
};

const NodeText = ({ title, subtitle }: { title: string; subtitle: string }) => (
  <div className="knode-text">
    <strong>{title}</strong>
    <span>{subtitle}</span>
  </div>
);

export const KnowledgeNode = memo(({ node, workspace, alwaysTokens, isSelected }: KnowledgeNodeProps) => {
  const transform = `translate(${node.x}px, ${node.y}px)`;
  const selected = isSelected ? " is-selected" : "";
  if (node.type === "workspace")
    return (
      <div className={`knode is-workspace${selected}`} data-node="workspace" style={{ "--ws": workspace.color, transform }}>
        <div className="knode-top">
          <span className="knode-icon">
            <NodeIcon name="workspace" />
          </span>
          <NodeText title={workspace.name} subtitle={workspace.path} />
        </div>
        <div className="knode-foot">
          <span>{`≈ ${compactTokens(alwaysTokens)} tokens siempre`}</span>
          <span className="knode-pill is-live">Workspace</span>
        </div>
        <i className="knode-handle is-right"></i>
      </div>
    );
  if (node.type === "group") {
    const group = node.group;
    const addKind = GROUP_KIND[group.id];
    return (
      <div className={`knode is-group${selected}`} data-node={node.id} style={{ transform }}>
        <i className="knode-handle is-left"></i>
        <div className="knode-top">
          <span className="knode-icon">
            <NodeIcon name={group.id} />
          </span>
          <NodeText title={group.title} subtitle={group.subtitle} />
        </div>
        <div className="knode-foot">
          <span>{group.tokens ? `≈ ${compactTokens(group.tokens)} tokens` : `${group.total} en total`}</span>
          <span className="knode-pill">{group.total}</span>
        </div>
        {addKind ? (
          <button type="button" className="knode-add" data-kadd={addKind} aria-label={`Agregar a ${group.title}`}>
            +
          </button>
        ) : null}
        <i className="knode-handle is-right"></i>
      </div>
    );
  }
  if (node.type === "more")
    return (
      <div className={`knode is-more${selected}`} data-node={node.id} style={{ transform }}>
        <i className="knode-handle is-left"></i>
        <div className="knode-top">
          <span className="knode-icon">
            <NodeIcon name="more" />
          </span>
          <NodeText title={`${node.count} más`} subtitle="Clic para ver la lista completa" />
        </div>
      </div>
    );
  const item = node.item;
  return (
    <div className={`knode is-item is-${item.kind}${selected}`} data-node={node.id} style={{ transform }}>
      <i className="knode-handle is-left"></i>
      <div className="knode-top">
        <span className="knode-icon">
          <NodeIcon name={KIND_ICON[item.kind]} />
        </span>
        <NodeText title={item.title} subtitle={item.subtitle || "—"} />
      </div>
      <div className="knode-foot">
        <span>{itemMeta(node)}</span>
        <span className="knode-pill" data-scope={item.scope}>
          {item.scope}
        </span>
      </div>
    </div>
  );
});
