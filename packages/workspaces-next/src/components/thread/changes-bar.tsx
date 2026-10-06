import { memo } from "react";
import type { FileDiff, TraceEntry } from "./thread-types";
import { useThreadUiStore } from "./thread-ui-store";

interface ChangesBarProps {
  trace: TraceEntry;
  files: FileDiff[];
  onOpenDiff: (trace: TraceEntry, file: string | null) => void;
}

// "› 2 archivos cambiados +29 −12 · Ver archivos ……… Abrir diff": the run's edits in one line.
export const ChangesBar = memo(({ trace, files, onOpenDiff }: ChangesBarProps) => {
  const isOpen = useThreadUiStore((state) => state.openChangeBars[trace.id] ?? false);
  const setToggle = useThreadUiStore((state) => state.setToggle);
  const added = files.reduce((total, file) => total + file.add, 0);
  const removed = files.reduce((total, file) => total + file.del, 0);
  const plural = files.length === 1 ? "" : "s";
  return (
    <div className="changes-bar" data-changes={trace.id} data-open={isOpen}>
      <div className="changes-head">
        <button type="button" className="changes-toggle" data-changes-toggle={trace.id} aria-expanded={isOpen} onClick={() => setToggle("openChangeBars", trace.id, !isOpen)}>
          <svg viewBox="0 0 24 24" width="13" height="13" className="changes-chevron">
            <path d="m9 6 6 6-6 6" />
          </svg>
          <span className="changes-count">
            {files.length} archivo{plural} cambiado{plural}
          </span>
          <span className="add">+{added}</span>
          <span className="del">−{removed}</span>
          <span className="changes-show">{isOpen ? "Ocultar" : "Ver archivos"}</span>
        </button>
        <button type="button" className="changes-open" data-open-diff={trace.id} onClick={() => onOpenDiff(trace, null)}>
          <svg viewBox="0 0 24 24" width="13" height="13">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <path d="M14 2v6h6M10 13h4M12 11v4M10 18h4" />
          </svg>
          Abrir diff
        </button>
      </div>
      <div className="changes-files">
        <div className="changes-files-clip">
          {files.map((file) => (
            <button key={file.file} type="button" className="changes-file" data-open-diff={trace.id} data-diff-file={file.file} title={file.file} onClick={() => onOpenDiff(trace, file.file)}>
              <span className="changes-file-name">{file.name}</span>
              <span className="changes-file-dir">{file.file.split("/").slice(-3, -1).join("/")}</span>
              <span className="add">+{file.add}</span>
              {file.del ? <span className="del">−{file.del}</span> : null}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
});
