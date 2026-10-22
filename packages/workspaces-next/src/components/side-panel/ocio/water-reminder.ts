import { useIslandExtrasStore } from "@/components/island/island-extras-store";
import { useRunsStore } from "@/live/runs-store";
import {
  MINUTE_MS,
  WATER_HOUR_AND_HALF_MINUTES,
  WATER_HOUR_MINUTES,
  WATER_RENOTIFY_MS,
  WATER_SNOOZE_MS,
} from "./ocio-constants";
import { todayLabel, useOcioStore } from "./ocio-store";

const showInIsland = (message: string | null) =>
  useIslandExtrasStore.setState({ water: message === null ? null : { message } });

export const drankWater = () => {
  const { water, setWater } = useOcioStore.getState();
  const cups = water.day === todayLabel() ? water.cups : 0;
  setWater({ day: todayLabel(), cups: cups + 1, last: Date.now(), snoozeUntil: 0, notifiedAt: 0 });
  showInIsland(null);
};

export const snoozeWater = () => {
  useOcioStore.getState().setWater({ snoozeUntil: Date.now() + WATER_SNOOZE_MS, notifiedAt: 0 });
  showInIsland(null);
};

// Interval 0 is "off" for checkWater; it comes back by picking an interval again in Ocio.
export const muteWater = () => {
  useOcioStore.getState().setWater({ interval: 0, snoozeUntil: 0, notifiedAt: 0 });
  showInIsland(null);
};

export const setWaterInterval = (interval: number) =>
  useOcioStore.getState().setWater({ interval, last: Date.now() });

export const testWaterNotice = () => {
  const minutes = Math.max(
    1,
    Math.round((Date.now() - useOcioStore.getState().water.last) / MINUTE_MS),
  );
  showInIsland(`Llevas ${minutes} ${minutes === 1 ? "minuto" : "minutos"} · es una prueba`);
};

// Checked every 30 s, only while you are looking at the app; it shows at the top, in the island, with "Listo" and
// "10 min" right there.
export const checkWater = () => {
  const { water, setWater } = useOcioStore.getState();
  useOcioStore.setState((current) => ({ waterTick: current.waterTick + 1 }));
  if (!water.interval || document.visibilityState !== "visible") return;
  const now = Date.now();
  if (now < water.snoozeUntil || now - water.last < water.interval * MINUTE_MS) return;
  const isClaudeWaiting = Object.keys(useRunsStore.getState().permissions).length > 0;
  if (water.skipWhenWaiting && isClaudeWaiting) return;
  if (water.notifiedAt && now - water.notifiedAt < WATER_RENOTIFY_MS) return;
  setWater({ notifiedAt: now });
  const minutes = Math.round((now - water.last) / MINUTE_MS);
  showInIsland(
    minutes >= WATER_HOUR_MINUTES && minutes < WATER_HOUR_AND_HALF_MINUTES
      ? "Llevas una hora"
      : `Llevas ${minutes} minutos`,
  );
};
