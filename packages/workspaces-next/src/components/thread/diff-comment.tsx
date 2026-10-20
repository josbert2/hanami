import { type ReactNode, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { create } from "zustand";
import { workspacesQuery } from "@/api/queries";
import { useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { composerActions } from "@/components/composer/composer-store";
import { promptElement } from "@/components/composer/utils/prompt-element";
import { notify } from "@/components/notify/notify";
import { usePaneWorkspaceId } from "./thread-pane-context";

export interface DiffCommentLine {
  tone: "add" | "del" | "ctx";
  oldNumber: number | null;
  newNumber: number | null;
  text: string;
}

// The line the comment points at: the new number, or the old one for a deleted line.
const lineNumberOf = (line: DiffCommentLine) => (line.tone === "del" ? line.oldNumber : (line.newNumber ?? line.oldNumber));

// The thread keeps some paths absolute ("~/dev/erp/src/x.tsx"): inside the workspace they go relative to its root, so
// the comment reads the same from the thread's diff and from the side panel.
const relativeToRoot = (path: string, root: string | undefined) => {
  if (!root) return path;
  const roots = [root, root.replace(/^\/home\/[^/]+/, "~")].map((candidate) => candidate.replace(/\/+$/, "") + "/");
  const match = roots.find((candidate) => path.startsWith(candidate));
  return match ? path.slice(match.length) : path;
};

export const diffCommentLocation = (path: string, line: DiffCommentLine) => {
  const number = lineNumberOf(line);
  return number == null ? path : `${path}:${number}`;
};

export const diffCommentKey = (path: string, line: DiffCommentLine) => `${path}\u0000${line.tone}\u0000${lineNumberOf(line) ?? ""}\u0000${line.text}`;

// Lines already commented, so the diff marks them while the draft is being written.
const useDiffCommentStore = create<{ commented: Record<string, true>; mark: (key: string) => void }>((set) => ({
  commented: {},
  mark: (key) => set((current) => ({ commented: { ...current.commented, [key]: true } })),
}));

export const useIsDiffLineCommented = (key: string) => useDiffCommentStore((state) => Boolean(state.commented[key]));

// "ruta:línea — comentario" at the end of the draft, one per line; it goes to Claude (or the queue) when you send it.
const addCommentToDraft = (entry: string) => {
  const current = composerActions().text;
  const next = current.trim() ? `${current.replace(/\s+$/, "")}\n${entry}` : entry;
  composerActions().setText(next);
  requestAnimationFrame(() => {
    const prompt = promptElement();
    prompt?.focus();
    if (prompt && document.activeElement === prompt) return prompt.setSelectionRange(next.length, next.length);
    // Behind a modal diff the prompt can't take focus yet: say so, and focus it when that diff closes.
    notify({ kind: "info", title: "Comentario agregado al mensaje" });
    document.querySelector("dialog[open]")?.addEventListener("close", () => requestAnimationFrame(() => promptElement()?.focus()), { once: true });
  });
};

export const DiffCommentButton = ({ isCommented, onClick }: { isCommented: boolean; onClick: () => void }) => (
  <button
    type="button"
    className={`diff-comment-add${isCommented ? " is-commented" : ""}`}
    title="Comentar esta línea"
    aria-label="Comentar esta línea"
    onClick={(event) => {
      event.preventDefault();
      event.stopPropagation();
      onClick();
    }}
  >
    <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  </button>
);

export const DiffCommentComposer = ({ path, line, onClose }: { path: string; line: DiffCommentLine; onClose: () => void }) => {
  const [comment, setComment] = useState("");
  // Its own thread's workspace: a kept thread may be from another one than the URL's.
  const routeWorkspaceId = useCurrentWorkspaceId();
  const workspaceId = usePaneWorkspaceId() ?? routeWorkspaceId;
  const { data: workspaces } = useQuery(workspacesQuery);
  const root = workspaces?.find((workspace) => workspace.id === workspaceId)?.path;
  const location = diffCommentLocation(relativeToRoot(path, root), line);
  const submit = () => {
    const body = comment.replace(/\r\n?/g, "\n").trim();
    if (!body) return;
    useDiffCommentStore.getState().mark(diffCommentKey(path, line));
    addCommentToDraft(`${location} — ${body}`);
    onClose();
  };
  return (
    <div className="diff-comment-composer" role="group" aria-label={`Comentar ${location}`}>
      <div className="diff-comment-box">
        <div className="diff-comment-location" title={location}>
          {location}
        </div>
        <textarea
          autoFocus
          rows={2}
          placeholder="Escribe tu comentario para el agente…"
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          onKeyDown={(event) => {
            event.stopPropagation();
            if (event.key === "Escape") {
              event.preventDefault();
              onClose();
            } else if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              submit();
            }
          }}
        />
        <div className="diff-comment-actions">
          <span className="diff-comment-hint">Enter comenta · Shift+Enter salto de línea · Esc cancela</span>
          <button type="button" className="ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className="primary" disabled={!comment.trim()} onClick={submit}>
            Comentar
          </button>
        </div>
      </div>
    </div>
  );
};

// Which line of a diff has its composer open (one at a time per diff).
export const useDiffCommentTarget = () => {
  const [openKey, setOpenKey] = useState<string | null>(null);
  return { openKey, open: setOpenKey, close: () => setOpenKey(null) };
};

// A diff row with the "+" to comment it, its mark once commented and, when open, the composer under it.
export const CommentableDiffRow = ({
  path,
  line,
  isOpen,
  onOpen,
  onClose,
  children,
}: {
  path: string;
  line: DiffCommentLine;
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  children: ReactNode;
}) => {
  const isCommented = useIsDiffLineCommented(diffCommentKey(path, line));
  return (
    <>
      <div className={`diff-row is-${line.tone}${isCommented ? " is-commented" : ""}${isOpen ? " is-commenting" : ""}`}>
        <DiffCommentButton isCommented={isCommented} onClick={isOpen ? onClose : onOpen} />
        {children}
      </div>
      {isOpen ? <DiffCommentComposer path={path} line={line} onClose={onClose} /> : null}
    </>
  );
};
