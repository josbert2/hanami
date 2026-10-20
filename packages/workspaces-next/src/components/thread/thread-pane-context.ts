import { createContext, useContext } from "react";

// The thread a row belongs to: several recent threads stay mounted (hidden) so going back to a tab is instant, and a
// row in a hidden one must not follow the stream or read the session from the URL (that's the open one, not its own).
export interface ThreadPaneInfo {
  isActive: boolean;
  workspaceId: string | null;
}

export const ThreadPaneContext = createContext<ThreadPaneInfo | null>(null);

/** Whether this row's thread is the one on screen (true outside a pooled thread). */
export const useIsPaneActive = () => useContext(ThreadPaneContext)?.isActive ?? true;
export const usePaneWorkspaceId = () => useContext(ThreadPaneContext)?.workspaceId;
