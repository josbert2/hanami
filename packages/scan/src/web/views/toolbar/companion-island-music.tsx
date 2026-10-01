import { Icon } from "~web/components/icon";
import { signalWidgetViews } from "~web/state";
import {
  getCurrentStation,
  signalIsMusicLoading,
  signalIsMusicPlaying,
  signalMusicError,
  skipStation,
  toggleMusic,
} from "~web/utils/music-player";
import { Big, IslandButton, Row, Who } from "./companion-island-views";

// The music player, in the island: what is on, play/pause and skip, and a way to the full station list.
export const IslandMusicPanel = (props: { onOpenStations: () => void }) => {
  const station = getCurrentStation();
  const isPlaying = signalIsMusicPlaying.value;
  const detail = signalMusicError.value
    ? signalMusicError.value
    : signalIsMusicLoading.value
      ? "conectando…"
      : station.description;
  return (
    <>
      <Who
        name="Música"
        action={isPlaying ? "sonando" : "en pausa"}
        dotColor={isPlaying ? "#a78bfa" : "#555"}
      />
      <Big>{station.name}</Big>
      <div className="truncate text-[13px] leading-[1.35] text-[#9398A1]">{detail}</div>
      <Row>
        <IslandButton onClick={() => skipStation(-1)}>
          <Icon name="icon-skip-back" size={13} />
        </IslandButton>
        <IslandButton isPrimary onClick={toggleMusic}>
          <span className="inline-flex items-center gap-1.5">
            <Icon name={isPlaying ? "icon-pause" : "icon-play"} size={12} />
            {isPlaying ? "Pausar" : "Reproducir"}
          </span>
        </IslandButton>
        <IslandButton onClick={() => skipStation(1)}>
          <Icon name="icon-skip-forward" size={13} />
        </IslandButton>
        <IslandButton
          onClick={() => {
            signalWidgetViews.value = { view: "music" };
            props.onOpenStations();
          }}
        >
          Estaciones
        </IslandButton>
      </Row>
    </>
  );
};
