import { useSignal } from "@preact/signals";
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
  sendPerformanceAlarm,
  signalPerformanceAlarm,
  startPerformanceAlarm,
} from "~web/utils/performance-alarm";
import { isEmbeddedInMobileLab } from "~web/utils/is-embedded-in-mobile-lab";
import { signalScreenRecording } from "~web/utils/screen-recording";
import { cn } from "~web/utils/helpers";
import { readSavedDestination } from "./agentation-send-bar";

const PerformanceAlarmCard = () => {
  const isSending = useSignal(false);
  const isSilenceMenuOpen = useSignal(false);
  const alarm = signalPerformanceAlarm.value;
  if (!alarm) return null;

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
      style={{ zIndex: WORKING_OVERLAY_Z_INDEX + 2, border: "1px solid #222", boxShadow: "0 12px 28px rgba(0, 0, 0, 0.4)" }}
    >
      <div className="flex items-center gap-2 text-[11.5px] text-[#fbbf24]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#f59e0b]" />
        Render lento
        <span className="ml-auto tabular-nums text-[#fbbf24]">{alarm.latencyMs} ms</span>
      </div>
      <div className="leading-4 text-[#bbb]">
        {mainComponent ? (
          <>
            <span className="text-white">{mainComponent.name}</span> se llevó {mainComponent.selfTimeMs} ms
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
  useEffect(() => (isEmbeddedInMobileLab() ? undefined : startPerformanceAlarm(readSavedDestination)), []);

  const shadowRoot = document.getElementById(REACT_SCAN_ROOT_ID)?.shadowRoot;
  if (!shadowRoot || !signalPerformanceAlarm.value || signalScreenRecording.value.status === "recording") {
    return null;
  }
  return createPortal(<PerformanceAlarmCard />, shadowRoot);
};
