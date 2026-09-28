import { useSignal } from "@preact/signals";
import { Icon } from "~web/components/icon";
import { type AgentationAnnotation, isCompletedAnnotation } from "~web/utils/agentation-server";
import { signalAgentationStatusAnnotations } from "~web/utils/agentation-status";
import { getWorkState } from "~web/utils/agentation-work-state";
import { RESOLUTION_SUMMARY_ATTRIBUTE } from "~web/utils/enrich-annotation";
import { cn } from "~web/utils/helpers";
import { DotMatrixCheck } from "./dot-matrix-check";
import { DotMatrixLoader } from "./dot-matrix-loader";

interface AnnotationWorkStatusProps {
  annotation: AgentationAnnotation;
  isCompact?: boolean;
}

interface ActivityEntry {
  texto: string;
  en: string;
}

const SECONDS_PER_MINUTE = 60;
const MINUTES_PER_HOUR = 60;

const readActivityLog = (annotation: AgentationAnnotation): Array<ActivityEntry> => {
  try {
    const activityLog: unknown = JSON.parse(annotation.attributes?.actividadLog ?? "[]");
    return Array.isArray(activityLog) ? activityLog : [];
  } catch {
    return [];
  }
};

const formatAgo = (isoDate: string | undefined) => {
  const elapsedSeconds = Math.max(0, Math.round((Date.now() - Date.parse(isoDate ?? "")) / 1000));
  if (Number.isNaN(elapsedSeconds)) return "";
  if (elapsedSeconds < SECONDS_PER_MINUTE) return `hace ${elapsedSeconds} s`;
  const elapsedMinutes = Math.round(elapsedSeconds / SECONDS_PER_MINUTE);
  if (elapsedMinutes < MINUTES_PER_HOUR) return `hace ${elapsedMinutes} min`;
  return `hace ${Math.round(elapsedMinutes / MINUTES_PER_HOUR)} h`;
};

const formatClock = (isoDate: string) =>
  new Date(isoDate).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

export const AnnotationWorkStatus = ({ annotation, isCompact }: AnnotationWorkStatusProps) => {
  const isLogOpen = useSignal(!isCompact);
  const workState = getWorkState(annotation, signalAgentationStatusAnnotations.value);
  const agentName = annotation.attributes?.tomadoPor ?? annotation.attributes?.destino;
  const activity = annotation.attributes?.actividad;
  const activityLog = readActivityLog(annotation);
  const isDone = isCompletedAnnotation(annotation) && annotation.status === "resolved";
  const summary = annotation.attributes?.[RESOLUTION_SUMMARY_ATTRIBUTE];

  const statusLine = isDone ? (
    <>
      <DotMatrixCheck />
      <span className="text-[#7ee2b8]">Hecho</span>
      {agentName && <span className="text-[#888]">· {agentName}</span>}
    </>
  ) : workState?.kind === "working" ? (
    <>
      <DotMatrixLoader size={16} dotSize={3} animated />
      <span className="text-[#cdb8ff]">Trabajando</span>
      {agentName && <span className="text-[#888]">· {agentName}</span>}
    </>
  ) : workState?.kind === "queued" ? (
    <>
      <Icon name="icon-history" size={14} className="text-[#999]" />
      <span className="text-[#ccc]">En cola #{workState.queuePosition}</span>
      {agentName && <span className="text-[#888]">· {agentName}</span>}
    </>
  ) : (
    <>
      <span className="w-1.5 h-1.5 rounded-full bg-[#555]" />
      <span className="text-[#888]">
        {annotation.attributes?.destino ? "Enviada, esperando a la sesión" : "Sin enviar"}
      </span>
    </>
  );

  return (
    <div
      className={cn("flex flex-col gap-1.5 rounded bg-[#101010]", isCompact ? "p-2" : "px-4 py-3")}
      style={{ border: isCompact ? "1px solid #1c1c1c" : undefined }}
    >
      <div className="flex items-center gap-2 text-[11.5px]">{statusLine}</div>
      {workState?.kind === "working" && activity && (
        <div className="flex items-center gap-2 pl-6 text-[11.5px] text-white">
          <span className="truncate">{activity}</span>
          <span className="shrink-0 text-[10.5px] text-[#666]">{formatAgo(annotation.attributes?.actividadEn)}</span>
        </div>
      )}
      {isDone && summary && (
        <div className="pl-6 text-[11.5px] leading-5 text-[#ddd] line-clamp-3">{summary}</div>
      )}
      {activityLog.length > 0 && (
        <div className="flex flex-col gap-1 pl-6">
          <button
            type="button"
            aria-expanded={isLogOpen.value}
            onClick={() => {
              isLogOpen.value = !isLogOpen.value;
            }}
            className="flex items-center gap-1 self-start text-[10.5px] text-[#888] hover:text-[#ccc]"
          >
            <Icon
              name="icon-chevron-right"
              size={10}
              className={cn("transition-transform", isLogOpen.value && "rotate-90")}
            />
            Lo que hizo ({activityLog.length})
          </button>
          {isLogOpen.value && (
            <ol className="flex flex-col gap-0.5 m-0 p-0 list-none">
              {activityLog.map((activityEntry, entryIndex) => (
                <li key={`${activityEntry.en}-${entryIndex}`} className="flex gap-2 text-[10.5px] leading-4">
                  <span className="shrink-0 text-[#555]">{formatClock(activityEntry.en)}</span>
                  <span
                    className={cn(
                      "min-w-0 break-words",
                      entryIndex === activityLog.length - 1 ? "text-[#ccc]" : "text-[#888]",
                    )}
                  >
                    {activityEntry.texto}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </div>
  );
};
