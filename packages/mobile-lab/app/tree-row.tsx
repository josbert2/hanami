import { Icon } from "./icons";
import type { TreeNode } from "./types";

const TREE_INDENT_PX = 12;

interface TreeRowProps {
  node: TreeNode;
  depth: number;
  openIds: Set<number>;
  selectedId: number | null;
  onToggle: (nodeId: number) => void;
  onSelect: (nodeId: number) => void;
  onHover: (nodeId: number) => void;
}

export const TreeRow = ({ node, depth, openIds, selectedId, onToggle, onSelect, onHover }: TreeRowProps) => {
  const isOpen = openIds.has(node.id);
  const hasChildren = node.children.length > 0;
  return (
    <>
      <div
        className={selectedId === node.id ? "tree-row is-selected" : "tree-row"}
        style={{ paddingLeft: 6 + depth * TREE_INDENT_PX }}
        data-node-id={node.id}
        onClick={() => onSelect(node.id)}
        onMouseEnter={() => onHover(node.id)}
      >
        <button
          type="button"
          className={isOpen ? "tree-caret is-open" : "tree-caret"}
          style={{ visibility: hasChildren ? "visible" : "hidden" }}
          aria-label={isOpen ? "Contraer" : "Expandir"}
          onClick={(event) => {
            event.stopPropagation();
            onToggle(node.id);
          }}
        >
          <Icon name="forward" size={10} />
        </button>
        {node.component && <span className="tree-component">&lt;{node.component}&gt;</span>}
        <span className="tree-label">{node.label}</span>
        {node.text && <span className="tree-text">{node.text}</span>}
      </div>
      {isOpen &&
        node.children.map((child) => (
          <TreeRow
            key={child.id}
            node={child}
            depth={depth + 1}
            openIds={openIds}
            selectedId={selectedId}
            onToggle={onToggle}
            onSelect={onSelect}
            onHover={onHover}
          />
        ))}
    </>
  );
};
