import { useSignal } from "@preact/signals";
import { useEffect } from "preact/hooks";
import { QUICK_SEND_STRIP_HEIGHT_PX } from "~web/constants";
import { ANY_AGENT, type ClaudeAgent, fetchClaudeAgents } from "~web/utils/agentation-server";
import {
  dismissQuickSend,
  pauseQuickSend,
  resumeQuickSend,
  sendQuickOffer,
  setQuickSendDestination,
  signalQuickSend,
} from "~web/utils/quick-send";
import { getDestinationLabel } from "./agentation-send-bar";
import { LensSelect } from "./lens-select";
import { signalIslandMode } from "~web/utils/companion-settings";
import { isEmbeddedInMobileLab } from "~web/utils/is-embedded-in-mobile-lab";

export const QuickSendStrip = () => {
  const agents = useSignal<Array<ClaudeAgent>>([]);
  const offer = signalQuickSend.value;

  useEffect(() => {
    if (!offer) return;
    fetchClaudeAgents().then(
      (claudeAgents) => {
        agents.value = claudeAgents;
      },
      () => {
        agents.value = [];
      },
    );
  }, [offer?.annotation.id]);

  // With the island on (outside the Lens app), the new annotation shows up there instead.
  const isShownByIsland = signalIslandMode.value !== "never" && !isEmbeddedInMobileLab();
  if (!offer || isShownByIsland) return null;
  const destinationOptions = [
    ANY_AGENT,
    ...agents.value.map((agent) => agent.name).filter((agentName) => agentName !== ANY_AGENT),
  ];
  if (!destinationOptions.includes(offer.destination)) destinationOptions.push(offer.destination);

  return (
    <div
      className="relative flex flex-col justify-center gap-1.5 w-full shrink-0 box-border px-3 font-mono text-[11px] bg-[#0a0a0a]"
      style={{ height: QUICK_SEND_STRIP_HEIGHT_PX, borderBottom: "1px solid #1a1a1a" }}
      onMouseEnter={pauseQuickSend}
      onMouseLeave={resumeQuickSend}
    >
      <div className="flex items-center gap-2 min-w-0">
        <span className="shrink-0 text-[#cdb8ff]">Nueva</span>
        <span className="flex-1 min-w-0 truncate text-[#bbb]">
          “{offer.annotation.comment ?? ""}”
        </span>
        <span className="shrink-0 max-w-[160px] flex">
          <LensSelect
            ariaLabel="Sesión que la recibe"
            value={offer.destination}
            onChange={setQuickSendDestination}
            onOpen={pauseQuickSend}
            options={destinationOptions.map((destination) => ({ value: destination, label: getDestinationLabel(destination) }))}
            className="h-6 pl-2.5 pr-1.5 rounded-full bg-[#1c1c1c] hover:bg-[#262626] text-[12px]"
          />
        </span>
      </div>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => void sendQuickOffer("ahora")}
          className="h-6 px-2.5 rounded bg-[#8e61e3] text-white hover:opacity-90"
        >
          Enviar
        </button>
        <button
          type="button"
          onClick={() => void sendQuickOffer("cola")}
          className="h-6 px-2.5 rounded bg-[#1a1426] text-[#cdb8ff] hover:bg-[#221a33]"
          style={{ border: "1px solid #3a2a5c" }}
        >
          A la cola
        </button>
        <button
          type="button"
          onClick={dismissQuickSend}
          className="h-6 px-2 rounded text-[#888] hover:text-white hover:bg-[#1e1e1e]"
        >
          Después
        </button>
        <span className="ml-auto text-[10.5px] text-[#666]">no se envía solo</span>
      </div>
    </div>
  );
};
