import { signal, useSignal } from "@preact/signals";
import { useEffect } from "preact/hooks";
import { createPortal } from "preact/compat";
import {
  MS_PER_HOUR,
  PERFORMANCE_ALARM_SILENCE_HOURS,
  REACT_SCAN_ROOT_ID,
  WORKING_OVERLAY_Z_INDEX,
} from "~web/constants";
import type { DeliveryMode } from "~web/utils/agentation-server";
import {
  dismissPerformanceAlarm,
  SILENCE_FOREVER,
  signalPerformanceAlarmEnabled,
  sendPerformanceAlarm,
  signalPerformanceAlarm,
  startPerformanceAlarm,
} from "~web/utils/performance-alarm";
import { isEmbeddedInMobileLab } from "~web/utils/is-embedded-in-mobile-lab";
import { signalScreenRecording } from "~web/utils/screen-recording";
import { cn, readLocalStorage, saveLocalStorage } from "~web/utils/helpers";
import { readSavedDestination } from "./agentation-send-bar";

const ALARM_MINIMIZED_STORAGE_KEY = "react-scan-perf-alarm-minimized-v1";

// Minimizado queda recordado: quien lo achica una vez no quiere que el próximo
// aviso le vuelva a saltar entero. Se guarda en localStorage y arranca de ahí.
const signalAlarmMinimized = /* @__PURE__ */ signal<boolean>(
  readLocalStorage<boolean>(ALARM_MINIMIZED_STORAGE_KEY) ?? false,
);
const setAlarmMinimized = (isMinimized: boolean) => {
  signalAlarmMinimized.value = isMinimized;
  saveLocalStorage(ALARM_MINIMIZED_STORAGE_KEY, isMinimized);
};

const PerformanceAlarmCard = () => {
  const isSending = useSignal(false);
  const isSilenceMenuOpen = useSignal(false);
  const alarm = signalPerformanceAlarm.value;
  if (!alarm) return null;

  // Minimizado: una pastilla chica arriba a la derecha. Un clic la vuelve a
  // abrir; la × la silencia una hora (el mismo gesto de "ya lo vi").
  if (signalAlarmMinimized.value) {
    return (
      <div
        className="fixed top-4 right-4 flex items-center gap-2 box-border px-2.5 h-7 rounded-full bg-[#0a0a0a] text-white font-mono text-[11px] pointer-events-auto lens-message-in"
        style={{
          zIndex: WORKING_OVERLAY_Z_INDEX + 2,
          border: "1px solid #222",
          boxShadow: "0 8px 20px rgba(0,0,0,0.35)",
        }}
      >
        <button
          type="button"
          title="Ver el aviso de render lento"
          onClick={() => setAlarmMinimized(false)}
          className="flex items-center gap-2 text-[#fbbf24] hover:text-white"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-[#f59e0b]" />
          <span className="tabular-nums">{alarm.latencyMs} ms</span>
        </button>
        <button
          type="button"
          title="Ocultar por una hora"
          onClick={() => dismissPerformanceAlarm(MS_PER_HOUR)}
          className="text-[#666] hover:text-white leading-none"
        >
          ×
        </button>
      </div>
    );
  }

  const send = (deliveryMode: DeliveryMode) => {
    if (isSending.value) return;
    isSending.value = true;
    sendPerformanceAlarm(alarm, readSavedDestination(), deliveryMode).finally(() => {
      isSending.value = false;
    });
  };

  const mainComponent = alarm.components[0];
  return (
    <div
      role="alert"
      className="fixed top-4 right-4 flex flex-col gap-2 box-border w-[300px] p-2.5 rounded-lg bg-[#0a0a0a] text-white font-mono text-[11px] pointer-events-auto lens-message-in"
      style={{
        zIndex: WORKING_OVERLAY_Z_INDEX + 2,
        border: "1px solid #222",
        boxShadow: "0 12px 28px rgba(0, 0, 0, 0.4)",
      }}
    >
      <div className="flex items-center gap-2 text-[11.5px] text-[#fbbf24]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#f59e0b]" />
        Render lento
        <span className="ml-auto tabular-nums text-[#fbbf24]">{alarm.latencyMs} ms</span>
        <button
          type="button"
          title="Minimizar"
          onClick={() => setAlarmMinimized(true)}
          className="shrink-0 -mr-1 w-5 h-5 flex items-center justify-center rounded text-[#888] hover:text-white hover:bg-[#1e1e1e] leading-none"
        >
          <span className="block w-2.5 h-px bg-current" />
        </button>
      </div>
      <div className="leading-4 text-[#bbb]">
        {mainComponent ? (
          <>
            <span className="text-white">{mainComponent.name}</span> se llevó{" "}
            {mainComponent.selfTimeMs} ms
            {alarm.fps === null ? "" : ` · ${alarm.fps} FPS`}
          </>
        ) : (
          alarm.trigger
        )}
      </div>
      {alarm.components.length > 1 && (
        <div className="flex flex-wrap gap-1">
          {alarm.components.slice(1).map((component) => (
            <span
              key={component.name}
              className="px-1.5 py-0.5 rounded bg-[#141414] text-[10.5px] text-[#888]"
            >
              {component.name} {component.selfTimeMs} ms
            </span>
          ))}
        </div>
      )}
      <div className="flex items-center gap-1.5 pt-0.5">
        <button
          type="button"
          disabled={isSending.value}
          onClick={() => send("ahora")}
          className="flex-1 h-7 rounded bg-[#8e61e3] text-white hover:opacity-90 disabled:opacity-50"
        >
          Enviar a Claude
        </button>
        <button
          type="button"
          disabled={isSending.value}
          onClick={() => send("cola")}
          className="h-7 px-2.5 rounded bg-[#1a1426] text-[#cdb8ff] hover:bg-[#221a33] disabled:opacity-50"
        >
          A la cola
        </button>
        <button
          type="button"
          aria-expanded={isSilenceMenuOpen.value}
          onClick={() => {
            isSilenceMenuOpen.value = !isSilenceMenuOpen.value;
          }}
          className={cn(
            "h-7 px-2 rounded hover:text-white hover:bg-[#1e1e1e]",
            isSilenceMenuOpen.value ? "bg-[#1e1e1e] text-white" : "text-[#999]",
          )}
        >
          Ignorar ▾
        </button>
      </div>
      {isSilenceMenuOpen.value && (
        <div className="flex flex-col gap-1.5 pt-2" style={{ borderTop: "1px solid #1a1a1a" }}>
          <span className="text-[10.5px] text-[#666]">
            No avisar de renders lentos en esta página por
          </span>
          <div className="grid gap-1" style={{ gridTemplateColumns: "repeat(6, minmax(0, 1fr))" }}>
            {PERFORMANCE_ALARM_SILENCE_HOURS.map((hours) => (
              <button
                key={hours}
                type="button"
                onClick={() => dismissPerformanceAlarm(hours * MS_PER_HOUR)}
                className="h-6 rounded bg-[#141414] text-[#ccc] hover:text-white hover:bg-[#1e1e1e]"
              >
                {hours} h
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => dismissPerformanceAlarm(SILENCE_FOREVER)}
            className="h-6 rounded text-[#f87171] hover:bg-[#1e1e1e]"
          >
            Ignorar para siempre
          </button>
        </div>
      )}
    </div>
  );
};

export const PerformanceAlarmToast = () => {
  const isEnabled = signalPerformanceAlarmEnabled.value;
  useEffect(
    () =>
      !isEnabled || isEmbeddedInMobileLab()
        ? undefined
        : startPerformanceAlarm(readSavedDestination),
    [isEnabled],
  );

  const shadowRoot = document.getElementById(REACT_SCAN_ROOT_ID)?.shadowRoot;
  if (
    !isEnabled ||
    !shadowRoot ||
    !signalPerformanceAlarm.value ||
    signalScreenRecording.value.status === "recording"
  ) {
    return null;
  }
  return createPortal(<PerformanceAlarmCard />, shadowRoot);
};
