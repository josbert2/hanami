import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { DiffCard } from "./diff-card";
import type { ToolItem } from "./thread-types";
import { fileDiffs } from "./utils/file-diffs";

export interface OpenDiff {
  tools: ToolItem[];
  file: string | null;
}

// "Abrir diff": every edit of the run as a diff card, in a sheet over the thread (a sibling of .app, like the legacy).
export const DiffDialog = ({ openDiff, onClose }: { openDiff: OpenDiff | null; onClose: () => void }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (openDiff && !dialog.open) dialog.showModal();
    if (!openDiff && dialog.open) dialog.close();
  }, [openDiff]);
  const files = openDiff ? fileDiffs(openDiff.tools) : [];
  const plural = files.length === 1 ? "" : "s";
  const title = openDiff?.file ? (files[0]?.name ?? "Cambios") : openDiff ? `${files.length} archivo${plural} cambiado${plural}` : "Cambios";
  return createPortal(
    <dialog
      className="modal diff-dialog"
      id="diff-dialog"
      ref={dialogRef}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
    >
      <div className="diff-dialog-head">
        <h1 id="diff-dialog-title">{title}</h1>
        <button type="button" className="ghost" id="diff-dialog-close" onClick={() => dialogRef.current?.close()}>
          Cerrar
        </button>
      </div>
      <div className="diff-dialog-body" id="diff-dialog-body">
        {openDiff?.tools.map((tool) => (
          <DiffCard key={tool.id} tool={tool} />
        ))}
      </div>
    </dialog>,
    document.body,
  );
};
