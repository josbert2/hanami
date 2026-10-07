import { notify } from "@/components/notify/notify";
import { SYNC_ARRIVED_NOTICE_GAP_MS } from "@/constants";
import type { LiveEvent } from "@/api/types";
import { useLiveEvent } from "./use-live-event";
import { writeUnmirrored } from "./prefs-mirror";
import { removeRaw } from "./profile-scope";

let lastOfferedAt = 0;

const writePrefs = (prefs: unknown) => {
  if (typeof prefs !== "object" || prefs === null) return;
  for (const [key, value] of Object.entries(prefs)) {
    try {
      if (value === null) removeRaw(key);
      else writeUnmirrored(key, typeof value === "string" ? value : JSON.stringify(value));
    } catch {}
  }
};

// What another PC synced lands here: its preferences go straight into this browser, and a notice (at most once a
// minute) offers a reload so notes, agents and settings show up.
const onSyncArrived = (event: LiveEvent) => {
  if (event.type === "sync-prefs") writePrefs(event.prefs);
  if (Date.now() - lastOfferedAt < SYNC_ARRIVED_NOTICE_GAP_MS) return;
  lastOfferedAt = Date.now();
  notify({ id: "sync-arrived", kind: "info", title: "Llegaron cambios de otra PC", body: "Notas, agentes o ajustes que editaste en otra PC ya están aquí.", actions: [{ label: "Recargar", tone: "primary", run: () => location.reload() }] });
};

export const useSyncArrivedNotice = () => {
  useLiveEvent("sync-prefs", onSyncArrived);
  useLiveEvent("sync-applied", onSyncArrived);
};
