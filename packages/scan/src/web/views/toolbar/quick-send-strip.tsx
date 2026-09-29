import { useSignal } from "@preact/signals";
import { useEffect } from "preact/hooks";
import { QUICK_SEND_COUNTDOWN_MS, QUICK_SEND_STRIP_HEIGHT_PX, QUICK_SEND_TICK_MS } from "~web/constants";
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

export const QuickSendStrip = () => {
  const agents = useSignal<Array<ClaudeAgent>>([]);
  const clockTick = useSignal(0);
  const offer = signalQuickSend.value;

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      clockTick.value = clockTick.peek() + 1;
    }, QUICK_SEND_TICK_MS);
    return () => window.clearInterval(intervalId);
  }, []);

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

  if (!offer) return null;
  void clockTick.value;
  const isPaused = offer.deadline === null;
  const liveRemainingMs = offer.deadline === null ? offer.remainingMs : Math.max(0, offer.deadline - Date.now());
  const remainingRatio = offer.remainingMs / QUICK_SEND_COUNTDOWN_MS;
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
        <span className="flex-1 min-w-0 truncate text-[#bbb]">“{offer.annotation.comment ?? ""}”</span>
        <select
          value={offer.destination}
          onChange={(event) => setQuickSendDestination(event.currentTarget.value)}
          onFocus={pauseQuickSend}
          className="shrink-0 max-w-[120px] h-6 px-1 rounded bg-[#141414] text-white outline-none"
          style={{ border: "1px solid #222" }}
        >
          {destinationOptions.map((destination) => (
            <option key={destination} value={destination}>
              {getDestinationLabel(destination)}
            </option>
          ))}
        </select>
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
        <span className="ml-auto text-[10.5px] text-[#666]">
          {isPaused ? "en pausa" : `se envía en ${Math.ceil(liveRemainingMs / 1000)} s`}
        </span>
      </div>
      <span className="absolute left-0 bottom-0 h-[2px] w-full bg-[#1a1a1a]">
        <span
          key={`${offer.annotation.id}-${offer.deadline ?? "paused"}`}
          className="block h-full bg-[#8e61e3] origin-left"
          style={{
            width: `${remainingRatio * 100}%`,
            animation: isPaused ? "none" : `lensQuickSendDrain ${offer.remainingMs}ms linear forwards`,
          }}
        />
      </span>
    </div>
  );
};
