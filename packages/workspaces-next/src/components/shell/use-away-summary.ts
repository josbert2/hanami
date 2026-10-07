import { useEffect } from "react";
import { workspacesQuery } from "@/api/queries";
import { apiRequest } from "@/api/client";
import type { Run } from "@/api/types";
import { notify } from "@/components/notify/notify";
import { escapeHtml } from "@/components/thread/utils/escape-html";
import { useGoToView } from "@/hooks/use-go-to-view";
import { useRunsStore } from "@/live/runs-store";
import { queryClient } from "@/query-client";

const AWAY_SUMMARY_AFTER_MS = 60 * 60 * 1000;
const LAST_SEEN_KEY = "lens-ws-last-seen";
const MARK_SEEN_EVERY_MS = 30_000;
const FIRST_CHECK_DELAY_MS = 2500;
const HOUR_MS = 3_600_000;

interface FinishedRun extends Run {
  endedAt?: number;
}

const readLastSeen = () => {
  try {
    return Number(localStorage.getItem(LAST_SEEN_KEY)) || 0;
  } catch {
    return 0;
  }
};
const markSeen = () => {
  try {
    localStorage.setItem(LAST_SEEN_KEY, String(Date.now()));
  } catch {}
};
const countOf = (count: number, one: string, many: string) => (count ? `${count} ${count === 1 ? one : many}` : "");

// "Mientras no estabas": back after more than an hour away (tab hidden or app closed), a card says what happened —
// runs that finished or failed, permissions waiting, and pedidos ready to review — with a way into the panel.
export const useAwaySummary = () => {
  const goToView = useGoToView();
  useEffect(() => {
    const showAwaySummary = async (since: number) => {
      const data = await apiRequest<{ recent?: FinishedRun[] }>(`/runs?since=${since}`).catch(() => null);
      const recent = (data?.recent ?? []).filter((run) => (run.endedAt ?? 0) > since);
      const finished = recent.filter((run) => run.state === "finished").length;
      const failed = recent.filter((run) => run.state === "error").length;
      const waiting = Object.keys(useRunsStore.getState().permissions).length;
      const workspaces = await queryClient.ensureQueryData(workspacesQuery).catch(() => []);
      const pedidoLists = await Promise.all(workspaces.map((workspace) => apiRequest<{ state?: string }[]>(`/workspaces/${workspace.id}/pedidos`).catch(() => [])));
      const review = pedidoLists.flat().filter((pedido) => pedido.state === "revisar").length;
      const parts = [
        countOf(finished, "corrida terminó", "corridas terminaron"),
        failed ? `${failed} con error` : "",
        countOf(waiting, "permiso te espera", "permisos te esperan"),
        countOf(review, "pedido para revisar", "pedidos para revisar"),
      ].filter(Boolean);
      if (!parts.length) return;
      const hours = Math.round((Date.now() - since) / HOUR_MS);
      notify({
        id: "away-summary",
        kind: "info",
        title: `Mientras no estabas${hours >= 1 ? ` (${hours} h)` : ""}`,
        body: escapeHtml(parts.join(" · ")),
        persistent: true,
        actions: [{ label: "Ver el panel", tone: "primary", run: () => void goToView("panel") }, ...(review ? [{ label: "Ver pedidos", run: () => void goToView("board") }] : [])],
      });
    };
    const checkAway = () => {
      const lastSeen = readLastSeen();
      if (lastSeen && Date.now() - lastSeen > AWAY_SUMMARY_AFTER_MS) void showAwaySummary(lastSeen);
      markSeen();
    };
    const onVisibility = () => (document.visibilityState === "visible" ? checkAway() : markSeen());
    document.addEventListener("visibilitychange", onVisibility);
    const seenTimer = window.setInterval(() => document.visibilityState === "visible" && markSeen(), MARK_SEEN_EVERY_MS);
    const firstCheck = window.setTimeout(checkAway, FIRST_CHECK_DELAY_MS);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearInterval(seenTimer);
      window.clearTimeout(firstCheck);
    };
  }, [goToView]);
};
