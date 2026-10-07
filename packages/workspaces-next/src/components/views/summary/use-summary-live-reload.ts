import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { useLiveEvent } from "@/live/use-live-event";
import { SUMMARY_RELOAD_DEBOUNCE_MS } from "./summary-constants";
import { summaryQueryKey } from "./summary-queries";

export const useSummaryLiveReload = () => {
  const queryClient = useQueryClient();
  const reloadTimerRef = useRef(0);
  const scheduleReload = () => {
    window.clearTimeout(reloadTimerRef.current);
    reloadTimerRef.current = window.setTimeout(() => void queryClient.invalidateQueries({ queryKey: summaryQueryKey }), SUMMARY_RELOAD_DEBOUNCE_MS);
  };
  useLiveEvent("run", scheduleReload);
  useLiveEvent("pedidos", scheduleReload);
  useLiveEvent("permission", scheduleReload);
  useLiveEvent("permission-resolved", scheduleReload);
  useEffect(() => () => window.clearTimeout(reloadTimerRef.current), []);
};
