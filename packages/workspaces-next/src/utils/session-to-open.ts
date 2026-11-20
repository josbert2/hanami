import { sessionsQuery } from "@/api/queries";
import type { Session } from "@/api/types";
import { LAST_SESSIONS_KEY } from "@/components/thread/session-tabs-store";
import { useRunsStore } from "@/live/runs-store";
import { queryClient } from "@/query-client";

// Mientras el servidor se reinicia la lista de sesiones falla: se reintenta en vez de tomarla por vacía, que mandaba
// al inicio vacío del workspace aunque tuviera chats.
const SERVER_WAIT_TRIES = 12;
const SERVER_WAIT_MS = 1500;

const fetchSessions = async (workspaceId: string): Promise<Session[]> => {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await queryClient.fetchQuery({ ...sessionsQuery(workspaceId), staleTime: 0 });
    } catch {
      if (attempt >= SERVER_WAIT_TRIES) return [];
      await new Promise((done) => setTimeout(done, SERVER_WAIT_MS));
    }
  }
};

const lastSessionOf = (workspaceId: string) => {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(LAST_SESSIONS_KEY) ?? "{}");
    return saved && typeof saved === "object" ? ((saved as Record<string, string>)[workspaceId] ?? null) : null;
  } catch {
    return null;
  }
};

// Abrir un workspace muestra la sesión con una corrida en vivo; si no, el último chat que tenías abierto ahí; si ya no
// existe, el más reciente. Una sesión nueva, solo si la pides.
export const sessionToOpen = async (workspaceId: string) => {
  const liveRun = Object.values(useRunsStore.getState().runs).find((run) => run.workspaceId === workspaceId && run.sessionId);
  if (liveRun?.sessionId) return liveRun.sessionId;
  const sessions = await fetchSessions(workspaceId);
  const last = lastSessionOf(workspaceId);
  if (last && sessions.some((session) => session.sessionId === last)) return last;
  return sessions[0]?.sessionId ?? null;
};
