import { create } from "zustand";
import { shownItemIds } from "./stream/stream-registry";
import type { TextItem, ThreadItem } from "./thread-types";

// The message you just sent shows in the thread at once, before the server answers: a provisional bubble that steps
// aside as soon as the real one (same text) arrives, or when the send fails.
interface PendingPrompt {
  sessionId: string;
  item: TextItem;
}

interface PendingPromptState {
  pending: PendingPrompt | null;
  show: (sessionId: string, text: string) => void;
  clear: () => void;
  settle: (itemId: string) => void;
}

// What the server took stays on screen through its own item; this is only the fallback if that never comes.
const SETTLE_MS = 10_000;

export const usePendingPromptStore = create<PendingPromptState>((set) => ({
  pending: null,
  show: (sessionId, text) => set({ pending: { sessionId, item: { kind: "text", role: "user", id: `pending-${Date.now()}`, text, at: Date.now() } } }),
  clear: () => set({ pending: null }),
  settle: (itemId) => window.setTimeout(() => set((state) => (state.pending?.item.id === itemId ? { pending: null } : state)), SETTLE_MS),
}));

// The thread's items with the provisional bubble at the end, unless its real copy is already there.
export const withPendingPrompt = (items: ThreadItem[], pending: PendingPrompt | null, sessionId: string | null) => {
  if (!pending || pending.sessionId !== sessionId) return items;
  const arrived = items.findLast((item) => item.kind === "text" && item.role === "user" && item.text === pending.item.text && (item.at ?? 0) >= (pending.item.at ?? 0) - 1000);
  if (!arrived) return [...items, pending.item];
  // The real bubble takes the provisional one's place without playing its entrance a second time.
  shownItemIds.add(arrived.id);
  return items;
};
