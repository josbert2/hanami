import { create } from "zustand";

/** The big plan view (plan-view.tsx): which session's list is open, if any. */
export const usePlanViewStore = create<{ open: { sessionId: string; listId: string } | null }>(() => ({ open: null }));
export const openPlanView = (sessionId: string, listId: string) => usePlanViewStore.setState({ open: { sessionId, listId } });
export const closePlanView = () => usePlanViewStore.setState({ open: null });
