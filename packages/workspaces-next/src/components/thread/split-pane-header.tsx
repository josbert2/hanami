import { useNavigate, useParams } from "@tanstack/react-router";
import type { Workspace } from "@/api/types";
import { useCurrentSessionId } from "@/hooks/use-current-workspace";
import { SessionTabIcon, TabCloseIcon } from "./session-tab-parts";
import { useSplitViewStore } from "./split-view-store";

// «Escribir aquí»: the right one becomes the open session (with the composer) and the left one moves to its place.
export const useSwapSplit = () => {
  const navigate = useNavigate();
  const route = useParams({ strict: false });
  const sessionId = useCurrentSessionId();
  return () => {
    const other = useSplitViewStore.getState().other;
    if (!other || other.sessionId !== sessionId) return;
    if (route.workspaceId && route.sessionId) useSplitViewStore.getState().open({ workspaceId: route.workspaceId, sessionId: route.sessionId, title: "" });
    else useSplitViewStore.getState().close();
    void navigate({ to: "/w/$workspaceId/s/$sessionId", params: { workspaceId: other.workspaceId, sessionId: other.sessionId } });
  };
};

// The second thread's own header: which session it is, and the button that closes the split.
export const SplitPaneHeader = ({ workspace, title }: { workspace: Workspace; title: string }) => {
  const close = useSplitViewStore((state) => state.close);
  return (
    <header className="split-pane-head">
      <SessionTabIcon workspace={workspace} asClaude />
      <span className="split-pane-what">
        <b>{title}</b>
        <span>{workspace.name}</span>
      </span>
      <button type="button" className="split-pane-btn" data-tip="Cerrar la vista dividida" aria-label="Cerrar la vista dividida" onClick={close}>
        <TabCloseIcon />
      </button>
    </header>
  );
};

// Where the composer goes in the second thread: one click and it becomes the open session.
export const SplitPaneWriteBar = () => {
  const swap = useSwapSplit();
  return (
    <button type="button" className="split-pane-write" onClick={swap}>
      Escribir en esta sesión
    </button>
  );
};
