import { create } from "zustand";

// Lo que le pasaste a un bot con «@bot:id» desde un chat: queda en ese chat como tarjeta, igual que un subagente.
export interface BotDelegation {
  key: string;
  botId: string;
  workspaceId: string;
  runId: string;
  text: string;
  at: number;
  /** El chat del bot donde corre, cuando ya se sabe (así la tarjeta lo encuentra después de recargar). */
  botSessionId?: string;
}

const STORAGE_KEY = "workspaces:bot-delegations";
const MAX_PER_SESSION = 20;

const load = (): Record<string, BotDelegation[]> => {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    return saved && typeof saved === "object" ? (saved as Record<string, BotDelegation[]>) : {};
  } catch {
    return {};
  }
};

interface BotDelegationsState {
  bySession: Record<string, BotDelegation[]>;
  add: (sessionId: string, delegation: BotDelegation) => void;
  setBotSession: (key: string, botSessionId: string) => void;
}

export const useBotDelegationsStore = create<BotDelegationsState>((set) => ({
  bySession: load(),
  add: (sessionId, delegation) =>
    set((current) => {
      const bySession = { ...current.bySession, [sessionId]: [...(current.bySession[sessionId] ?? []), delegation].slice(-MAX_PER_SESSION) };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(bySession));
      return { bySession };
    }),
  setBotSession: (key, botSessionId) =>
    set((current) => {
      const bySession = Object.fromEntries(Object.entries(current.bySession).map(([sessionId, list]) => [sessionId, list.map((entry) => (entry.key === key ? { ...entry, botSessionId } : entry))]));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(bySession));
      return { bySession };
    }),
}));
