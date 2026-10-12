import { getCurrentWindow } from "@tauri-apps/api/window";
import { Pause, Play, RotateCcw, Square, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/api";
import { RECORDING_TICK_MS } from "@/constants";
import { useTauriEvent } from "@/hooks/use-tauri-event";
import type { RecordingState } from "@/types";
import { cn } from "@/utils/cn";
import { formatDuration } from "@/utils/format-duration";

interface ClockReading {
  state: RecordingState;
  receivedAt: number;
}

const ControlButton = ({ label, onClick, children, className }: { label: string; onClick: () => void; children: React.ReactNode; className?: string }) => (
  <button
    type="button"
    title={label}
    aria-label={label}
    onClick={onClick}
    className={cn("grid size-9 place-items-center rounded-full text-zinc-200 transition-colors hover:bg-white/10 hover:text-white [&>svg]:size-[17px]", className)}
  >
    {children}
  </button>
);

export const RecordingControls = () => {
  const [reading, setReading] = useState<ClockReading | null>(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    void api.recordingState().then((state) => {
      setReading({ state, receivedAt: Date.now() });
      void getCurrentWindow().show();
    });
    const ticker = window.setInterval(() => setNow(Date.now()), RECORDING_TICK_MS);
    return () => window.clearInterval(ticker);
  }, []);

  useTauriEvent<RecordingState>("recording-state", (state) => setReading({ state, receivedAt: Date.now() }));

  const isPaused = reading?.state.isPaused ?? false;
  const elapsedMs = reading ? reading.state.elapsedMs + (isPaused ? 0 : now - reading.receivedAt) : 0;

  return (
    <div data-tauri-drag-region className="hud flex h-full items-center gap-1 rounded-full pr-1.5 pl-4">
      <span className={cn("size-2.5 shrink-0 rounded-full bg-red-500", !isPaused && "animate-pulse")} />
      <span data-tauri-drag-region className="w-16 pl-2 text-headline font-medium tabular-nums">
        {formatDuration(elapsedMs)}
      </span>
      <span data-tauri-drag-region className="flex-1 text-callout text-zinc-400">
        {isPaused ? "En pausa" : "Grabando"}
      </span>
      <ControlButton label={isPaused ? "Reanudar (Ctrl+Alt+P)" : "Pausar (Ctrl+Alt+P)"} onClick={() => void api.recordingTogglePause()}>
        {isPaused ? <Play /> : <Pause />}
      </ControlButton>
      <ControlButton label="Reiniciar (Ctrl+Alt+Retroceso)" onClick={() => void api.recordingRestart()}>
        <RotateCcw />
      </ControlButton>
      <ControlButton label="Descartar" onClick={() => void api.recordingCancel()} className="hover:text-red-400">
        <Trash2 />
      </ControlButton>
      <button
        type="button"
        title="Detener (Ctrl+Alt+Enter)"
        onClick={() => void api.recordingStop()}
        className="ml-1 flex h-9 items-center gap-1.5 rounded-full bg-red-500 px-3.5 text-body font-semibold text-white transition-colors hover:bg-red-400 [&>svg]:size-3.5 [&>svg]:fill-current"
      >
        <Square />
        Detener
      </button>
    </div>
  );
};
