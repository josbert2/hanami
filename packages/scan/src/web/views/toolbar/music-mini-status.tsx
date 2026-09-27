import { Icon } from "~web/components/icon";
import { MINI_STATUS_HEIGHT_PX } from "~web/constants";
import { signalWidgetViews } from "~web/state";
import {
  getCurrentStation,
  pauseMusic,
  signalIsMusicLoading,
  signalIsMusicMiniStatusVisible,
  skipStation,
} from "~web/utils/music-player";

const EQUALIZER_BAR_DELAYS_MS = [0, 180, 360];

export const MusicMiniStatus = () => {
  if (!signalIsMusicMiniStatusVisible.value) return null;
  const currentStation = getCurrentStation();

  return (
    <div
      className="flex items-end gap-2 shrink-0 pl-3 pr-4 pb-1.5 font-mono text-[11px] text-white bg-[#0a0a0a]"
      style={{ height: MINI_STATUS_HEIGHT_PX, borderBottom: "1px solid #1a1a1a" }}
    >
      <span className="flex items-end gap-[2px] h-2.5 mb-[7px] shrink-0" aria-hidden="true">
        {EQUALIZER_BAR_DELAYS_MS.map((delayMs) => (
          <span
            key={delayMs}
            className="music-equalizer-bar w-[2px] h-full rounded-[1px] bg-[#8e61e3]"
            style={{ animationDelay: `${delayMs}ms` }}
          />
        ))}
      </span>
      <button
        type="button"
        title="Abrir reproductor"
        onClick={() => {
          signalWidgetViews.value = { view: "music" };
        }}
        className="flex-1 min-w-0 h-6 truncate text-left hover:text-[#cdb8ff] transition-colors"
      >
        {currentStation.name}
        <span className="text-[#666]">
          {" · "}
          {signalIsMusicLoading.value ? "conectando…" : currentStation.description}
        </span>
      </button>
      <button
        type="button"
        title="Pausar"
        onClick={pauseMusic}
        className="flex items-center justify-center w-6 h-6 shrink-0 rounded text-[#999] hover:text-white hover:bg-[#1e1e1e]"
      >
        <Icon name="icon-pause" size={11} />
      </button>
      <button
        type="button"
        title="Siguiente"
        onClick={() => skipStation(1)}
        className="flex items-center justify-center w-6 h-6 shrink-0 rounded text-[#999] hover:text-white hover:bg-[#1e1e1e]"
      >
        <Icon name="icon-skip-forward" size={11} />
      </button>
    </div>
  );
};
