import { useEffect } from "react";
import { notify } from "@/components/notify/notify";
import { continueSession } from "./continue-session";
import { useContinueStore } from "./continue-store";

const MAX_TIMER_MS = 2 ** 31 - 1;

// Mounted once (root layout): when the soonest scheduled chat's limit resets, it continues it. Workspaces has to be
// open; if it opens after the time, the overdue ones go at once.
export const ContinueClock = () => {
  const scheduled = useContinueStore((state) => state.scheduled);
  useEffect(() => {
    const soonest = Object.values(scheduled).sort((first, second) => first.at - second.at)[0];
    if (!soonest) return;
    const timer = window.setTimeout(
      () => {
        useContinueStore.getState().cancel(soonest.sessionId);
        void continueSession(soonest.workspaceId, soonest.sessionId).then((isSent) => {
          if (isSent) notify({ kind: "info", title: "Se reinició el límite", body: "Seguí con el chat que había quedado cortado.", workspaceId: soonest.workspaceId });
        });
      },
      Math.min(MAX_TIMER_MS, Math.max(0, soonest.at - Date.now())),
    );
    return () => window.clearTimeout(timer);
  }, [scheduled]);
  return null;
};
