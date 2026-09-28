import { useSignal } from "@preact/signals";
import { useEffect } from "preact/hooks";
import { Icon } from "~web/components/icon";
import { THREAD_TIMER_TICK_MS } from "~web/constants";
import type { AgentationAnnotation } from "~web/utils/agentation-server";
import { signalAgentationStatusAnnotations } from "~web/utils/agentation-status";
import { getWorkState } from "~web/utils/agentation-work-state";
import { cn } from "~web/utils/helpers";
import { DotMatrixLoader } from "./dot-matrix-loader";
import { AgentAvatar } from "./thread-parts";

interface ThreadThinkingProps {
  annotation: AgentationAnnotation;
}

interface ActivityEntry {
  texto: string;
  en: string;
}

const RUN_START_TEXT = "Leyendo el pedido";
const MILLISECONDS_PER_SECOND = 1000;

const readActivityLog = (annotation: AgentationAnnotation): Array<ActivityEntry> => {
  try {
    const activityLog: unknown = JSON.parse(annotation.attributes?.actividadLog ?? "[]");
    return Array.isArray(activityLog) ? activityLog : [];
  } catch {
    return [];
  }
};

const readCurrentRun = (activityLog: Array<ActivityEntry>) => {
  const runStartIndex = activityLog
    .map((activityEntry) => activityEntry.texto)
    .lastIndexOf(RUN_START_TEXT);
  return runStartIndex === -1 ? activityLog : activityLog.slice(runStartIndex);
};

const formatClock = (isoDate: string) =>
  new Date(isoDate).toLocaleTimeString("es", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

const ElapsedTimer = ({ startedAt }: { startedAt: number }) => {
  const now = useSignal(Date.now());
  useEffect(() => {
    const intervalId = window.setInterval(() => {
      now.value = Date.now();
    }, THREAD_TIMER_TICK_MS);
    return () => window.clearInterval(intervalId);
  }, []);
  return (
    <span className="shrink-0 tabular-nums text-[10.5px] text-[#777]">
      {Math.max(0, (now.value - startedAt) / MILLISECONDS_PER_SECOND).toFixed(1)}s
    </span>
  );
};

export const ThreadThinking = ({ annotation }: ThreadThinkingProps) => {
  const isStepsOpen = useSignal(false);
  const workState = getWorkState(annotation, signalAgentationStatusAnnotations.value);
  if (!workState) return null;

  if (workState.kind === "queued") {
    return (
      <div className="lens-message-in flex items-center gap-2 self-start">
        <AgentAvatar isLarge />
        <div
          className="flex items-center gap-2 text-[12px] text-[#bbb]"
          style={{
            padding: "8px 12px",
            borderRadius: "4px 16px 16px 16px",
            background: "#121212",
            border: "1px dashed #2a2a2a",
          }}
        >
          <Icon name="icon-history" size={13} className="text-[#999]" />
          En cola #{workState.queuePosition} · entra cuando termine lo que está haciendo
        </div>
      </div>
    );
  }

  const currentRun = readCurrentRun(readActivityLog(annotation));
  const activity = annotation.attributes?.actividad ?? currentRun.at(-1)?.texto ?? "Pensando";
  const startedAt =
    Date.parse(currentRun[0]?.en ?? annotation.attributes?.actividadEn ?? "") || Date.now();

  return (
    <div className="lens-message-in flex gap-2 self-start max-w-[85%] min-w-0">
      <AgentAvatar isLarge />
      <div
        className="flex flex-col gap-2 min-w-0"
        style={{
          padding: "10px 14px",
          borderRadius: "4px 16px 16px 16px",
          background: "#121212",
          border: "1px solid #2a2340",
        }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <DotMatrixLoader size={16} dotSize={3} animated />
          <span className="lens-shimmer-text truncate text-[12.5px] leading-5">{activity}</span>
          <ElapsedTimer startedAt={startedAt} />
        </div>
        {currentRun.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <button
              type="button"
              aria-expanded={isStepsOpen.value}
              onClick={() => {
                isStepsOpen.value = !isStepsOpen.value;
              }}
              className="flex items-center gap-1 self-start text-[10.5px] text-[#888] hover:text-[#ccc]"
            >
              <Icon
                name="icon-chevron-right"
                size={10}
                className={cn("transition-transform", isStepsOpen.value && "rotate-90")}
              />
              Pasos ({currentRun.length})
            </button>
            {isStepsOpen.value && (
              <ol
                className="flex flex-col m-0 p-0 list-none"
                style={{ borderLeft: "1px solid #2a2a2a", marginLeft: "5px" }}
              >
                {currentRun.map((activityEntry, stepIndex) => {
                  const isCurrentStep = stepIndex === currentRun.length - 1;
                  return (
                    <li
                      key={`${activityEntry.en}-${stepIndex}`}
                      className="relative flex gap-2 text-[10.5px] leading-4"
                      style={{ padding: "3px 0 3px 12px" }}
                    >
                      <span
                        className="absolute rounded-full"
                        style={{
                          left: "-4px",
                          top: "7px",
                          width: "7px",
                          height: "7px",
                          background: isCurrentStep ? "#8e61e3" : "#333",
                          boxShadow: isCurrentStep ? "0 0 0 3px rgba(142, 97, 227, 0.25)" : "none",
                        }}
                      />
                      <span className="shrink-0 tabular-nums text-[#555]">
                        {formatClock(activityEntry.en)}
                      </span>
                      <span
                        className={cn(
                          "min-w-0 break-words",
                          isCurrentStep ? "text-[#ddd]" : "text-[#888]",
                        )}
                      >
                        {activityEntry.texto}
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
