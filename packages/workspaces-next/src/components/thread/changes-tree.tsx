import { type ReactNode, useMemo, useState } from "react";
import { useFileIcons } from "@/hooks/use-file-icons";
import type { FileDiff } from "./thread-types";

interface TreeFolder {
  kind: "folder";
  path: string;
  label: string;
  add: number;
  del: number;
  children: TreeNode[];
}
interface TreeFile {
  kind: "file";
  path: string;
  label: string;
  add: number;
  del: number;
}
type TreeNode = TreeFolder | TreeFile;

// The files under their folders, like an editor's explorer: the shared start of the paths is left out, a folder with a
// single folder inside reads as one row («Service/Mcp»), folders first and both in alphabetical order.
const buildTree = (files: FileDiff[]) => {
  const split = files.map((file) => file.file.split("/").filter(Boolean));
  let shared = split.length > 1 ? Math.min(...split.map((parts) => parts.length - 1)) : Math.max(0, (split[0]?.length ?? 1) - 1);
  const first = split[0] ?? [];
  for (let index = 0; index < shared; index += 1) {
    if (split.some((parts) => parts[index] !== first[index])) {
      shared = index;
      break;
    }
  }
  const root: TreeFolder = { kind: "folder", path: "", label: "", add: 0, del: 0, children: [] };
  files.forEach((file, fileIndex) => {
    const parts = (split[fileIndex] ?? []).slice(shared);
    let folder = root;
    root.add += file.add;
    root.del += file.del;
    parts.slice(0, -1).forEach((part, depth) => {
      const path = parts.slice(0, depth + 1).join("/");
      let next = folder.children.find((child): child is TreeFolder => child.kind === "folder" && child.path === path);
      if (!next) {
        next = { kind: "folder", path, label: part, add: 0, del: 0, children: [] };
        folder.children.push(next);
      }
      next.add += file.add;
      next.del += file.del;
      folder = next;
    });
    folder.children.push({ kind: "file", path: file.file, label: parts.at(-1) ?? file.name, add: file.add, del: file.del });
  });
  const compact = (node: TreeNode): TreeNode => {
    if (node.kind === "file") return node;
    let current = node;
    for (let only = current.children[0]; current.children.length === 1 && only?.kind === "folder"; only = current.children[0]) {
      current = { ...only, label: current.label ? `${current.label}/${only.label}` : only.label };
    }
    const children = current.children.map(compact).sort((first, second) => (first.kind === second.kind ? first.label.localeCompare(second.label) : first.kind === "folder" ? -1 : 1));
    return { ...current, children };
  };
  return (compact(root) as TreeFolder).children;
};

const Counts = ({ add, del }: { add: number; del: number }) => (
  <span className="ctree-counts">
    <span className="add">+{add}</span>
    <span className="del">−{del}</span>
  </span>
);

interface ChangesTreeProps {
  files: FileDiff[];
  traceId: string;
  onOpenFile: (file: string) => void;
  /** The file's diff, unfolded under its row in the thread; without it a file row opens the diff sheet. */
  renderDiff?: (file: string) => ReactNode;
}

export const ChangesTree = ({ files, traceId, onOpenFile, renderDiff }: ChangesTreeProps) => {
  const tree = useMemo(() => buildTree(files), [files]);
  const [closed, setClosed] = useState<string[]>([]);
  const [unfolded, setUnfolded] = useState<string[]>([]);
  const icons = useFileIcons();

  const renderNode = (node: TreeNode, depth: number): React.ReactNode => {
    const indent = { "--depth": depth } as React.CSSProperties;
    if (node.kind === "file") {
      const icon = icons.fileIcon(node.path);
      if (!renderDiff) {
        return (
          <button key={node.path} type="button" role="treeitem" className="ctree-row is-file" style={indent} data-open-diff={traceId} data-diff-file={node.path} title={node.path} onClick={() => onOpenFile(node.path)}>
            <span className="ctree-twisty" aria-hidden="true" />
            {icon ? <img className="ctree-icon" src={icon} alt="" /> : <span className="ctree-icon" />}
            <span className="ctree-name">{node.label}</span>
            <Counts add={node.add} del={node.del} />
          </button>
        );
      }
      // The file's diff unfolds right here (like Orca's changed files); the corner button still opens it in the sheet.
      const isUnfolded = unfolded.includes(node.path);
      return (
        <div key={node.path} role="group" className="ctree-file">
          <div className="ctree-file-head">
            <button
              type="button"
              role="treeitem"
              aria-expanded={isUnfolded}
              className="ctree-row is-file is-foldable"
              style={indent}
              data-diff-file={node.path}
              title={node.path}
              onClick={() => setUnfolded((current) => (isUnfolded ? current.filter((path) => path !== node.path) : [...current, node.path]))}
            >
              <svg className="ctree-twisty" viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
                <path d="m9 6 6 6-6 6" />
              </svg>
              {icon ? <img className="ctree-icon" src={icon} alt="" /> : <span className="ctree-icon" />}
              <span className="ctree-name">{node.label}</span>
              <Counts add={node.add} del={node.del} />
            </button>
            <button type="button" className="ctree-sheet" data-open-diff={traceId} aria-label={`Abrir el diff de ${node.label} aparte`} data-tip="Abrir aparte" onClick={() => onOpenFile(node.path)}>
              <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
                <path d="M14 4h6v6M20 4l-8 8M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4" />
              </svg>
            </button>
          </div>
          {isUnfolded ? (
            <div className="ctree-diff" style={indent}>
              {renderDiff(node.path)}
            </div>
          ) : null}
        </div>
      );
    }
    const isOpen = !closed.includes(node.path);
    const icon = icons.folderIcon(node.label, isOpen);
    return (
      <div key={node.path} role="group">
        <button type="button" role="treeitem" aria-expanded={isOpen} className="ctree-row is-folder" style={indent} onClick={() => setClosed((current) => (isOpen ? [...current, node.path] : current.filter((path) => path !== node.path)))}>
          <svg className="ctree-twisty" viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
            <path d="m9 6 6 6-6 6" />
          </svg>
          {icon ? <img className="ctree-icon" src={icon} alt="" /> : <span className="ctree-icon" />}
          <span className="ctree-name">{node.label}</span>
          <Counts add={node.add} del={node.del} />
        </button>
        {isOpen ? node.children.map((child) => renderNode(child, depth + 1)) : null}
      </div>
    );
  };

  return (
    <div className="ctree" role="tree" aria-label="Archivos cambiados">
      {tree.map((node) => renderNode(node, 0))}
    </div>
  );
};
