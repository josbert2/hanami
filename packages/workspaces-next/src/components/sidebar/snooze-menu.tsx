import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { workspacesQuery } from "@/api/queries";
import { useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { notify } from "@/components/notify/notify";
import { formatWhen } from "@/utils/format-when";
import { useSidebarActionsStore } from "./sidebar-actions-store";
import { useSaveWorkspaceField } from "./use-save-workspace-field";
import { snoozeTimes } from "./utils/snooze-times";

// Snoozing a session (after T3 Code): it leaves the list until the time you pick, then comes back on its own.
export const SnoozeMenu = () => {
  const menu = useSidebarActionsStore((store) => store.snoozeMenu);
  const closeMenu = useSidebarActionsStore((store) => store.closeSnoozeMenu);
  const workspaceId = useCurrentWorkspaceId();
  const queryClient = useQueryClient();
  const { mutate: saveField } = useSaveWorkspaceField();

  useEffect(() => {
    if (!menu) return;
    const closeOnOutside = (event: MouseEvent) => {
      if (!(event.target instanceof Element && event.target.closest(".snooze-menu, .session-snooze"))) closeMenu();
    };
    document.addEventListener("click", closeOnOutside);
    return () => document.removeEventListener("click", closeOnOutside);
  }, [menu, closeMenu]);

  const choose = (sessionId: string, at: number) => {
    closeMenu();
    const workspace = queryClient.getQueryData(workspacesQuery.queryKey)?.find((candidate) => candidate.id === workspaceId);
    if (!workspace) return;
    saveField({ workspaceId: workspace.id, changes: { snoozedSessions: { ...(workspace.snoozedSessions ?? {}), [sessionId]: at } } });
    notify({ kind: "info", title: "Sesión pospuesta", body: `Vuelve a la lista ${formatWhen(at)}.` });
  };

  return createPortal(
    <div className="snooze-menu" role="menu" hidden={!menu} style={menu ? { left: `${menu.left}px`, top: `${menu.top}px` } : undefined}>
      {menu ? (
        <>
          <div className="snooze-head">Posponer hasta…</div>
          {snoozeTimes().map((time) => (
            <button key={time.label} type="button" role="menuitem" data-snooze-at={time.at} data-snooze-id={menu.sessionId} onClick={() => choose(menu.sessionId, time.at)}>
              <span>{time.label}</span>
              <small>{formatWhen(time.at)}</small>
            </button>
          ))}
        </>
      ) : null}
    </div>,
    document.body,
  );
};
