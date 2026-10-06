import { useQuery } from "@tanstack/react-query";
import { memo, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { notify } from "@/components/notify/notify";
import { CodeTokens } from "@/components/thread/code-tokens";
import { DiffDialog, type OpenDiff } from "@/components/thread/diff-dialog";
import { useThreadStore } from "@/components/thread/thread-store";
import type { ThreadItem } from "@/components/thread/thread-types";
import { highlightCode } from "@/components/thread/utils/highlight-code";
import { useCurrentSessionId } from "@/hooks/use-current-workspace";
import { BYTES_PER_KILOBYTE } from "./side-panel-constants";
import { fileQuery, folderQuery } from "./side-panel-queries";
import { useSidePanelStore } from "./side-panel-store";
import type { FolderEntry } from "./side-panel-types";
import { claudeEditsFor } from "./utils/claude-edits-for";

interface FilesSurfaceProps {
  workspaceId: string | null;
  workspaceName: string;
  isActive: boolean;
}

const NO_ITEMS: ThreadItem[] = [];

const FolderIcon = () => (
  <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
);
const FileIcon = () => (
  <>
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
    <path d="M14 2v6h6"></path>
  </>
);

const FolderEntryRow = memo(
  ({
    entry,
    fullPath,
    isCurrent,
    onPick,
  }: {
    entry: FolderEntry;
    fullPath: string;
    isCurrent: boolean;
    onPick: (entry: FolderEntry, fullPath: string) => void;
  }) => (
    <button
      type="button"
      className={`files-entry is-${entry.type}`}
      data-folder={entry.type === "dir" ? fullPath : undefined}
      data-file={entry.type === "dir" ? undefined : fullPath}
      aria-current={isCurrent}
      onClick={() => onPick(entry, fullPath)}
    >
      <svg viewBox="0 0 24 24" width="14" height="14">
        {entry.type === "dir" ? <FolderIcon /> : <FileIcon />}
      </svg>
      <span>{entry.name}</span>
    </button>
  ),
);

const CodeLines = memo(({ text }: { text: string }) => (
  <>
    {text.split("\n").map((line, index) => (
      <div className="code-line" key={index}>
        <span className="code-no">{index + 1}</span>
        <span className="code-text">
          {line ? <CodeTokens tokens={highlightCode(line)} /> : " "}
        </span>
      </div>
    ))}
  </>
));

// Archivos: a folder list with breadcrumbs, and the picked file with line numbers, its uncommitted diff and what
// Claude changed in it during this session.
export const FilesSurface = ({ workspaceId, workspaceName, isActive }: FilesSurfaceProps) => {
  const { filesPath, openFilePath, setFilesPath, setOpenFilePath, setSurface, setFlashDiffFile } =
    useSidePanelStore(
      useShallow((state) => ({
        filesPath: state.filesPath,
        openFilePath: state.openFilePath,
        setFilesPath: state.setFilesPath,
        setOpenFilePath: state.setOpenFilePath,
        setSurface: state.setSurface,
        setFlashDiffFile: state.setFlashDiffFile,
      })),
    );
  const sessionId = useCurrentSessionId();
  const items = useThreadStore((state) =>
    sessionId ? (state.itemsByKey[sessionId] ?? NO_ITEMS) : NO_ITEMS,
  );
  const [openDiff, setOpenDiff] = useState<OpenDiff | null>(null);
  const folder = useQuery({
    ...folderQuery(workspaceId ?? "", filesPath),
    enabled: Boolean(workspaceId) && isActive,
  });
  const file = useQuery({
    ...fileQuery(workspaceId ?? "", openFilePath ?? ""),
    enabled: Boolean(workspaceId && openFilePath),
  });
  const listing = folder.data;
  const parts = listing?.path ? listing.path.split("/") : [];
  const claudeEdits = openFilePath ? claudeEditsFor(items, openFilePath) : [];

  const pickEntry = (entry: FolderEntry, fullPath: string) =>
    entry.type === "dir" ? setFilesPath(fullPath) : setOpenFilePath(fullPath);
  const showClaudeEdits = () => {
    if (!claudeEdits.length)
      return notify({ kind: "info", title: "Claude no tocó este archivo en esta sesión" });
    setOpenDiff({ tools: claudeEdits, file: null });
  };

  return (
    <div className="surface-files" id="surface-files">
      <div className="files-tree">
        <div className="files-crumbs" id="files-crumbs">
          {listing ? (
            <>
              <button type="button" data-folder="" onClick={() => setFilesPath("")}>
                {workspaceName}
              </button>
              {parts.map((part, index) => {
                const partPath = parts.slice(0, index + 1).join("/");
                return [
                  <span key={`${partPath}-separator`}>/</span>,
                  <button
                    key={partPath}
                    type="button"
                    data-folder={partPath}
                    onClick={() => setFilesPath(partPath)}
                  >
                    {part}
                  </button>,
                ];
              })}
            </>
          ) : null}
        </div>
        <div className="files-list" id="files-list">
          {listing?.entries.map((entry) => {
            const fullPath = listing.path ? `${listing.path}/${entry.name}` : entry.name;
            return (
              <FolderEntryRow
                key={fullPath}
                entry={entry}
                fullPath={fullPath}
                isCurrent={openFilePath === fullPath}
                onPick={pickEntry}
              />
            );
          })}
        </div>
      </div>
      <div className="files-view">
        <div className="files-view-head" id="files-view-head">
          {openFilePath && file.data ? (
            <>
              <span className="files-view-path" data-tip={openFilePath}>
                {openFilePath}
              </span>
              <span className="files-view-actions">
                <button
                  type="button"
                  className="files-view-action"
                  data-file-action="diff"
                  onClick={() => {
                    setFlashDiffFile(openFilePath);
                    setSurface("diff");
                  }}
                >
                  Diff sin commit
                </button>
                <button
                  type="button"
                  className={`files-view-action${claudeEdits.length ? " is-claude" : ""}`}
                  data-file-action="claude"
                  onClick={showClaudeEdits}
                >
                  Cambios de Claude{claudeEdits.length ? ` · ${claudeEdits.length}` : ""}
                </button>
              </span>
            </>
          ) : (
            "Elige un archivo"
          )}
        </div>
        <div className="files-code" id="files-code">
          {file.data?.binary ? (
            <div className="files-binary">
              Archivo binario ({Math.round((file.data.size ?? 0) / BYTES_PER_KILOBYTE)} KB)
            </div>
          ) : file.data ? (
            <CodeLines text={String(file.data.text ?? "")} />
          ) : null}
        </div>
      </div>
      {openDiff ? <DiffDialog openDiff={openDiff} onClose={() => setOpenDiff(null)} /> : null}
    </div>
  );
};
