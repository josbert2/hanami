import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { apiRequest } from "@/api/client";
import { RangeInput } from "../appearance/range-input";

interface Screen {
  index: number;
  name: string;
  brightness?: number;
  error?: string;
}

interface ScreensStatus {
  state: "off" | "starting" | "ready" | "error";
  screens: Screen[];
  error: string | null;
}

interface BrightnessChange {
  value: number;
  indexes?: number[];
}

const STARTING_POLL_MS = 3000;
const ALL_SCREENS = -1;

const screensQuery = queryOptions({
  queryKey: ["screens"],
  queryFn: ({ signal }) => apiRequest<ScreensStatus>("/screens", { signal }),
  refetchInterval: (query) => (query.state.data?.state === "starting" || query.state.data?.state === "off" ? STARTING_POLL_MS : false),
});

export const ScreensCard = () => {
  const queryClient = useQueryClient();
  const status = useQuery(screensQuery);
  const [drafts, setDrafts] = useState<Record<number, number>>({});
  const change = useMutation({
    mutationFn: (next: BrightnessChange) => apiRequest<ScreensStatus>("/screens/brightness", { method: "POST", body: next }),
    onSuccess: (next) => queryClient.setQueryData(screensQuery.queryKey, next),
    onSettled: () => setDrafts({}),
  });
  const refresh = useMutation({
    mutationFn: () => apiRequest<ScreensStatus>("/screens/refresh", { method: "POST" }),
    onSuccess: (next) => queryClient.setQueryData(screensQuery.queryKey, next),
  });
  const screens = status.data?.screens ?? [];
  const readable = screens.filter((screen) => typeof screen.brightness === "number");
  const average = readable.length ? Math.round(readable.reduce((total, screen) => total + (screen.brightness ?? 0), 0) / readable.length) : 50;
  const valueOf = (index: number, fallback: number) => drafts[index] ?? fallback;
  const hint = status.data?.state === "error" ? status.data.error : status.data?.state === "ready" ? "Por DDC/CI. Si una no responde, revisa que DDC/CI esté activado en el menú del monitor." : "Buscando tus pantallas (Windows tarda unos 25 s la primera vez)…";

  const row = (key: number, label: string, fallback: number, indexes?: number[]) => (
    <div className="settings-row" key={key}>
      <div className="w-[150px] shrink-0">
        <div className="settings-label">{label}</div>
      </div>
      <div className="flex flex-1 items-center gap-[10px] [&>input]:min-w-0 [&>input]:flex-1">
        <RangeInput
          id={`screen-brightness-${key}`}
          min={0}
          max={100}
          step={1}
          value={valueOf(key, fallback)}
          onValue={(value) => setDrafts({ ...drafts, [key]: value })}
          onCommit={() => {
            if (drafts[key] !== undefined) change.mutate({ value: drafts[key], indexes });
          }}
        />
        <span className="settings-hint m-0 w-[34px] shrink-0 text-right">{valueOf(key, fallback)}%</span>
      </div>
    </div>
  );

  return (
    <>
      <div className="mb-[10px] flex items-center justify-between [&>h2]:m-0">
        <h2>Pantallas</h2>
        <button type="button" className="settings-button is-quiet" disabled={refresh.isPending || status.data?.state !== "ready"} onClick={() => refresh.mutate()}>
          {refresh.isPending ? "Buscando…" : "Buscar de nuevo"}
        </button>
      </div>
      <p className="settings-hint mb-[12px]">{change.error?.message ?? hint}</p>
      <div className="settings-card">
        {screens.length > 1 ? row(ALL_SCREENS, "Todas", average) : null}
        {screens.map((screen) =>
          typeof screen.brightness === "number" ? (
            row(screen.index, screen.name, screen.brightness, [screen.index])
          ) : (
            <div className="settings-row" key={screen.index}>
              <div className="settings-label">{screen.name}</div>
              <div className="settings-hint">No responde: {screen.error}</div>
            </div>
          ),
        )}
        {!screens.length ? (
          <div className="settings-row">
            <div className="settings-hint">{status.data?.state === "ready" ? "Windows no encontró pantallas con DDC/CI." : "Buscando…"}</div>
          </div>
        ) : null}
      </div>
    </>
  );
};
