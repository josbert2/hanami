import { MINI_STATUS_HEIGHT_PX } from "~web/constants";
import { signalIsWorkBoardOpen, signalThreadModalAnnotationId } from "~web/state";
import {
  signalAgentationStatus,
  signalIsAgentationMiniStatusVisible,
} from "~web/utils/agentation-status";
import { cn } from "~web/utils/helpers";
import { isEmbeddedInMobileLab } from "~web/utils/is-embedded-in-mobile-lab";
import { DotMatrixCheck } from "./dot-matrix-check";
import { DotMatrixLoader } from "./dot-matrix-loader";

const STATUS_LOADER_SIZE_PX = 20;
const STATUS_LOADER_DOT_PX = 3.6;

const STATUS_LABELS = {
  working: "trabajando",
  waiting: "esperando tu respuesta",
  queued: "en cola",
  done: "hecho",
};

export const AgentationMiniStatus = () => {
  const status = signalAgentationStatus.value;
  // Inside the Lens app its Claude line already shows this state.
  if (!signalIsAgentationMiniStatusVisible.value || !status || isEmbeddedInMobileLab()) return null;
  const isDone = status.kind === "done";

  return (
    <button
      type="button"
      title={status.kind === "waiting" ? "Responder la pregunta" : "Abrir el panel de trabajo"}
      onClick={() => {
        if (status.kind === "waiting" && status.annotationId) {
          signalThreadModalAnnotationId.value = status.annotationId;
          return;
        }
        signalIsWorkBoardOpen.value = true;
      }}
      className="flex items-end gap-2 w-full shrink-0 pl-3 pr-4 pb-2.5 font-mono text-[11px] text-left bg-[#0a0a0a] hover:bg-[#101010] transition-colors"
      style={{ height: MINI_STATUS_HEIGHT_PX, borderBottom: "1px solid #1a1a1a" }}
    >
      <span className="flex items-center h-5 shrink-0">
        {status.kind === "waiting" ? (
          <span className="w-2 h-2 rounded-full bg-[#f59e0b] lens-working-ping" />
        ) : isDone ? <DotMatrixCheck /> : <DotMatrixLoader
            size={STATUS_LOADER_SIZE_PX}
            dotSize={STATUS_LOADER_DOT_PX}
            animated={status.kind === "working"}
          />}
      </span>
      <span className="flex-1 min-w-0 truncate leading-[18px]">
        <span
          className={cn(
            isDone ? "text-[#7ee2b8]" : status.kind === "waiting" ? "text-[#fbbf24]" : "text-[#cdb8ff]",
          )}
        >
          {STATUS_LABELS[status.kind]}
          {status.agentName ? ` · ${status.agentName}` : ""}
        </span>
        {status.comment && <span className="text-[#888]"> — {status.comment}</span>}
      </span>
      {status.queuedCount > 0 && status.kind !== "queued" && (
        <span className="shrink-0 px-1.5 rounded bg-[#1e1e1e] leading-[18px] text-[10px] text-[#999]">
          +{status.queuedCount} en cola
        </span>
      )}
      {status.kind === "queued" && (
        <span className="shrink-0 leading-[18px] text-[#999]">{status.queuedCount}</span>
      )}
    </button>
  );
};
