import { useSignal } from "@preact/signals";
import { useEffect, useLayoutEffect, useRef } from "preact/hooks";
import { Icon } from "~web/components/icon";
import { HOVER_EDITOR_MENU_OPEN_MS, HOVER_EDITOR_WIDGET_EASING } from "~web/constants";
import { signalWidgetViews } from "~web/state";
import { cn } from "~web/utils/helpers";
import {
  MUSIC_CATEGORIES,
  MUSIC_STATIONS,
  type MusicCategoryId,
  getCurrentStation,
  openStationOnYoutube,
  placeYoutubeFrame,
  selectStation,
  setMusicVolume,
  setRainLevel,
  signalIsMusicLoading,
  signalIsMusicPlaying,
  signalMusicError,
  signalMusicVolume,
  signalPlaylistPosition,
  signalRainLevel,
  skipStation,
  toggleMusic,
} from "~web/utils/music-player";
import { DotMatrixLoader } from "./dot-matrix-loader";
import { LofitoAmbienceList } from "./lofito-ambience-list";
import { LofitoSceneList } from "./lofito-scene-list";
import { LofitoScenePlayer } from "./lofito-scene-player";

interface VolumeSliderProps {
  label: string;
  icon: string;
  value: number;
  onChange: (value: number) => void;
}

type MusicTabId = MusicCategoryId | "scenes" | "ambience";

const LOFITO_TABS: Array<{ id: MusicTabId; label: string }> = [
  { id: "scenes", label: "Escenas" },
  { id: "ambience", label: "Ambiente" },
];

const NOW_PLAYING_LOADER_SIZE_PX = 30;
const NOW_PLAYING_LOADER_DOT_PX = 4.5;
const PLAYING_LOADER_ID = "dotm-square-1";
const EQUALIZER_BAR_DELAYS_MS = [0, 180, 360];

const EqualizerBars = () => (
  <span className="flex items-end gap-[2px] h-3" aria-hidden="true">
    {EQUALIZER_BAR_DELAYS_MS.map((delayMs) => (
      <span
        key={delayMs}
        className="music-equalizer-bar w-[3px] h-full rounded-[1px] bg-[#8e61e3]"
        style={{ animationDelay: `${delayMs}ms` }}
      />
    ))}
  </span>
);

const VolumeSlider = ({ label, icon, value, onChange }: VolumeSliderProps) => (
  <label className="flex items-center gap-2.5" title={`${label}: ${Math.round(value * 100)}%`}>
    <Icon name={icon} size={13} className="shrink-0 text-[#999]" />
    <span className="w-16 shrink-0 text-[11px] text-[#999]">{label}</span>
    <input
      type="range"
      min={0}
      max={100}
      step={1}
      value={Math.round(value * 100)}
      aria-label={label}
      onInput={(event) => onChange(Number(event.currentTarget.value) / 100)}
      className="hover-editor-range flex-1"
      style={{ "--range-fill": `${value * 100}%` }}
    />
  </label>
);

export const MusicView = () => {
  const currentStation = getCurrentStation();
  const activeCategoryId = useSignal<MusicTabId>(currentStation.categoryId);
  const refView = useRef<HTMLDivElement>(null);
  const refVideoSlot = useRef<HTMLDivElement>(null);
  const isPlaying = signalIsMusicPlaying.value;
  const isLoading = signalIsMusicLoading.value;

  useLayoutEffect(() => {
    refView.current?.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: HOVER_EDITOR_MENU_OPEN_MS,
      easing: HOVER_EDITOR_WIDGET_EASING,
    });
  }, []);

  useEffect(() => {
    let frameId = 0;
    const followVideoSlot = () => {
      const videoSlot = refVideoSlot.current;
      if (videoSlot && signalWidgetViews.peek().view === "music") {
        const slotRect = videoSlot.getBoundingClientRect();
        placeYoutubeFrame({
          left: slotRect.left,
          top: slotRect.top,
          width: slotRect.width,
          height: slotRect.height,
        });
      } else {
        placeYoutubeFrame(null);
      }
      frameId = requestAnimationFrame(followVideoSlot);
    };
    frameId = requestAnimationFrame(followVideoSlot);
    return () => {
      cancelAnimationFrame(frameId);
      placeYoutubeFrame(null);
    };
  }, []);

  const categoryStations = MUSIC_STATIONS.filter(
    (station) => station.categoryId === activeCategoryId.value,
  );

  return (
    <div
      ref={refView}
      aria-label="Música para trabajar"
      className="flex flex-col flex-1 min-h-0 w-full font-mono text-[12px] text-white"
    >
      <div
        className="flex items-end justify-between h-12 shrink-0 pb-1.5 pl-3 pr-4"
        style={{ borderBottom: "1px solid #1a1a1a" }}
      >
        <span className="flex items-center gap-2 h-7 text-[#999]">
          <Icon name="icon-music" size={13} />
          Música para trabajar
        </span>
        <button
          type="button"
          title="Cerrar"
          onClick={() => {
            signalWidgetViews.value = { view: "none" };
          }}
          className="flex items-center justify-center w-7 h-7 rounded text-[#999] hover:text-white hover:bg-[#1e1e1e]"
        >
          <Icon name="icon-close" size={12} />
        </button>
      </div>
      {currentStation.youtubeId && isPlaying ? (
        <div
          ref={refVideoSlot}
          className="shrink-0 mx-3 mt-3 aspect-video rounded-md bg-[#141414]"
          style={{ border: "1px solid #1f1f1f" }}
        />
      ) : (
        <LofitoScenePlayer />
      )}
      <div className="flex items-center gap-3 p-3 shrink-0">
        <span
          className="flex items-center justify-center w-12 h-12 shrink-0 rounded-md bg-[#141414]"
          style={{ border: "1px solid #1f1f1f" }}
        >
          <DotMatrixLoader
            key={isPlaying && !isLoading ? "playing" : "paused"}
            loaderId={PLAYING_LOADER_ID}
            colorPreset="solid-theme"
            size={NOW_PLAYING_LOADER_SIZE_PX}
            dotSize={NOW_PLAYING_LOADER_DOT_PX}
            animated={isPlaying && !isLoading}
            ariaLabel={isPlaying ? "Reproduciendo" : "En pausa"}
          />
        </span>
        <span className="flex-1 min-w-0">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-[13px] font-semibold">{currentStation.name}</span>
            {isPlaying && !isLoading && <EqualizerBars />}
          </span>
          <span className="block truncate text-[11px] text-[#777]">
            {isLoading
              ? "Conectando…"
              : signalPlaylistPosition.value
                ? `Tema ${signalPlaylistPosition.value.trackNumber} de ${signalPlaylistPosition.value.trackCount} · ${currentStation.name}`
                : currentStation.description}
          </span>
        </span>
      </div>

      <div className="flex items-center justify-center gap-3 pb-3 shrink-0">
        <button
          type="button"
          title="Anterior"
          onClick={() => skipStation(-1)}
          className="flex items-center justify-center w-8 h-8 rounded-full text-[#999] hover:text-white hover:bg-[#1e1e1e] transition-colors"
        >
          <Icon name="icon-skip-back" size={14} />
        </button>
        <button
          type="button"
          title={isPlaying ? "Pausar" : "Reproducir"}
          onClick={toggleMusic}
          className="flex items-center justify-center w-11 h-11 rounded-full bg-[#8e61e3] text-white hover:scale-105 active:scale-95 transition-transform"
          style={{ boxShadow: "0 0 0 4px rgba(142, 97, 227, 0.15)" }}
        >
          <Icon name={isPlaying ? "icon-pause" : "icon-play"} size={17} />
        </button>
        <button
          type="button"
          title="Siguiente"
          onClick={() => skipStation(1)}
          className="flex items-center justify-center w-8 h-8 rounded-full text-[#999] hover:text-white hover:bg-[#1e1e1e] transition-colors"
        >
          <Icon name="icon-skip-forward" size={14} />
        </button>
      </div>

      {signalMusicError.value && (
        <div className="mx-3 mb-2 px-2.5 py-1.5 rounded bg-[#ef4444]/10 text-[11px] text-[#fca5a5]">
          {signalMusicError.value}
        </div>
      )}

      <div className="flex flex-col gap-2.5 px-3 pb-3 shrink-0">
        <VolumeSlider
          label="Volumen"
          icon="icon-volume"
          value={signalMusicVolume.value}
          onChange={setMusicVolume}
        />
        <VolumeSlider
          label="+ Lluvia"
          icon="icon-cloud-rain"
          value={signalRainLevel.value}
          onChange={setRainLevel}
        />
      </div>

      <div
        className="flex gap-1 px-3 pt-2.5 pb-2 shrink-0 overflow-x-auto"
        style={{ borderTop: "1px solid #1a1a1a", scrollbarWidth: "none" }}
      >
        {[...MUSIC_CATEGORIES, ...LOFITO_TABS].map((musicCategory) => (
          <button
            key={musicCategory.id}
            type="button"
            aria-pressed={activeCategoryId.value === musicCategory.id}
            onClick={() => {
              activeCategoryId.value = musicCategory.id;
            }}
            className={cn(
              "flex-none h-7 px-2 rounded whitespace-nowrap transition-colors",
              activeCategoryId.value === musicCategory.id
                ? "bg-[#8e61e3]/25 text-white"
                : "text-[#999] hover:text-white hover:bg-[#1e1e1e]",
            )}
          >
            {musicCategory.label}
          </button>
        ))}
      </div>

      <div
        className="flex flex-col flex-1 min-h-0 pb-2.5 overflow-y-auto"
        style={{ scrollbarWidth: "thin" }}
      >
        {activeCategoryId.value === "scenes" && <LofitoSceneList />}
        {activeCategoryId.value === "ambience" && <LofitoAmbienceList />}
        {categoryStations.map((station) => {
          const isCurrent = station.id === currentStation.id;
          return (
            <button
              key={station.id}
              type="button"
              title={
                station.isEmbedBlocked
                  ? "Este canal no permite reproducirse aquí: se abre en YouTube"
                  : undefined
              }
              onClick={() =>
                station.isEmbedBlocked ? openStationOnYoutube(station) : selectStation(station.id)
              }
              className={cn(
                "flex items-center gap-2.5 mx-1.5 px-2 py-1.5 rounded text-left transition-colors",
                isCurrent ? "bg-[#8e61e3]/12" : "hover:bg-[#141414]",
              )}
            >
              <span className="flex items-center justify-center w-4 shrink-0">
                {isCurrent && isPlaying ? (
                  <EqualizerBars />
                ) : (
                  <Icon name="icon-play" size={10} className="text-[#555]" />
                )}
              </span>
              <span className="flex-1 min-w-0">
                <span className={cn("block truncate", isCurrent ? "text-[#cdb8ff]" : "text-white")}>
                  {station.name}
                </span>
                <span className="block truncate text-[10.5px] text-[#666]">
                  {station.description}
                </span>
              </span>
              {station.isEmbedBlocked && (
                <Icon name="icon-external-link" size={11} className="shrink-0 text-[#777]" />
              )}
              {(station.streamUrl || station.youtubeId) && !station.isEmbedBlocked && (
                <span className="shrink-0 px-1 rounded text-[9px] tracking-wide text-[#fca5a5] bg-[#ef4444]/15">
                  EN VIVO
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
