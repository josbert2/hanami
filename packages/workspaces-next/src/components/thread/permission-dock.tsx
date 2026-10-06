import { useEffect } from "react";
import type { Run, Session } from "@/api/types";
import { PermissionCard } from "./permission-card";
import { PERMISSION_WHERE_CHARS } from "./thread-constants";
import type { ThreadPermission } from "./thread-types";

interface PermissionDockProps {
  permissions: ThreadPermission[];
  runs: Record<string, Run>;
  sessions: Session[];
  viewRunId: string | null;
  onChoose: (permissionId: string, choice: string) => void;
  onOpenRun: (run: Run) => void;
}

// Every permission of the workspace waits above the composer, the open session's too: inline at the end of the thread
// it could sit below the fold while you were scrolled up. Others say which session they belong to.
export const PermissionDock = ({ permissions, runs, sessions, viewRunId, onChoose, onOpenRun }: PermissionDockProps) => {
  // Enter allows and Esc rejects the waiting permission, unless you are typing something.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.key !== "Enter" && event.key !== "Escape") || event.shiftKey || event.metaKey || event.ctrlKey || event.altKey) return;
      const card = [...document.querySelectorAll("#messages .perm-card, #permission-dock .perm-card")].at(-1);
      if (!card || document.querySelector("dialog[open]")) return;
      const field = event.target instanceof Element ? event.target.closest("input, textarea, select, [contenteditable]") : null;
      if (field && !(field instanceof HTMLTextAreaElement && field.id === "prompt" && !field.value.trim())) return;
      event.preventDefault();
      card.querySelector<HTMLButtonElement>(event.key === "Enter" ? '[data-choice="allow"]' : '[data-choice="deny"]')?.click();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);
  return (
    <div className="permission-dock" id="permission-dock" hidden={!permissions.length}>
      {permissions.map((permission) => {
        const run = runs[permission.runId];
        const session = sessions.find((candidate) => candidate.sessionId === (run?.sessionId ?? permission.sessionId));
        const where = session?.title ?? run?.title ?? "otra sesión";
        const isHere = viewRunId !== null && permission.runId === viewRunId;
        return (
          <div key={permission.id} className="permission-dock-item">
            {isHere ? null : (
              <button type="button" className="permission-dock-where" data-dock-open={permission.runId} onClick={() => run && onOpenRun(run)}>
                En «{where.slice(0, PERMISSION_WHERE_CHARS)}» · abrir
              </button>
            )}
            <PermissionCard permission={permission} onChoose={onChoose} />
          </div>
        );
      })}
    </div>
  );
};
