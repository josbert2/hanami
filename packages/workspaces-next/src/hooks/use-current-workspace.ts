import { useParams } from "@tanstack/react-router";
import { createContext, useContext } from "react";

// The split view's second thread (components/thread/split-pane.tsx) reads its own workspace and session instead of the
// route's: everything under it that asks for "the current one" gets that pane's.
export const PaneScopeContext = createContext<{ workspaceId: string; sessionId: string } | null>(null);

export const useCurrentWorkspaceId = () => {
  const scope = useContext(PaneScopeContext);
  const params = useParams({ strict: false });
  return scope ? scope.workspaceId : (params.workspaceId ?? null);
};
export const useCurrentSessionId = () => {
  const scope = useContext(PaneScopeContext);
  const params = useParams({ strict: false });
  return scope ? scope.sessionId : (params.sessionId ?? null);
};
export const useIsSplitPane = () => useContext(PaneScopeContext) !== null;
