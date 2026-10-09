import { LOFITO_EFFECTS, LOFITO_SETS } from "@legacy-ui/ocio/lofito-catalog.js";
import { Fragment, useEffect, useRef } from "react";
import { useShallow } from "zustand/react/shallow";
import { MUSIC_TABS, STATIONS } from "./ocio-constants";
import { useOcioStore } from "./ocio-store";
import type { MusicTab, SceneWithSet } from "./ocio-types";
import {
  ALL_SCENES,
  applyRain,
  applySetMix,
  applyVolume,
  currentScene,
  nextStation,
  play,
  setEffect,
  stationLabel,
  togglePlay,
} from "./music-player";

const STATION_GROUPS = [...new Set(STATIONS.map((station) => station.group))];
const isMusicTab = (value: string): value is MusicTab => MUSIC_TABS.some(([id]) => id === value);
const sceneVideo = (scene: SceneWithSet | undefined, isNight: boolean, isWeather: boolean) =>
  scene
    ? (isWeather && isNight && scene.weatherNightVideo) ||
      (isWeather && scene.weatherVideo) ||
      (isNight && scene.nightVideo) ||
      scene.dayVideo
    : "";
const weatherWord = (kind: SceneWithSet["weatherKind"]) =>
  kind === "snow" ? "Nieve" : kind === "fire" ? "Fuego" : "Lluvia";

const Scene = ({
  scene,
  isNight,
  isWeather,
}: {
  scene: SceneWithSet | undefined;
  isNight: boolean;
  isWeather: boolean;
}) => {
  const { setMusic } = useOcioStore.getState();
  const videoRef = useRef<HTMLVideoElement>(null);
  const source = sceneVideo(scene, isNight, isWeather);
  // React sets `muted` only as a property; the legacy markup carries the attribute too.
  useEffect(() => {
    videoRef.current?.setAttribute("muted", "");
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) videoRef.current?.pause();
  }, [source]);
  // The scene is a 1440p loop: it only plays while you can see it. With the side panel closed or the window hidden it
  // stays mounted (the music keeps going) but decoding it would cost most of a CPU core.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let isInView = false;
    const sync = () => {
      const shouldPlay = isInView && document.visibilityState === "visible" && !matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (shouldPlay && video.paused) void video.play().catch(() => {});
      else if (!shouldPlay && !video.paused) video.pause();
    };
    const observer = new IntersectionObserver(([entry]) => {
      isInView = Boolean(entry?.isIntersecting);
      sync();
    });
    observer.observe(video);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [source]);
  const stepScene = (step: number) => {
    const index = ALL_SCENES.findIndex((candidate) => candidate.id === scene?.id);
    setMusic({
      sceneId: ALL_SCENES[(index + step + ALL_SCENES.length) % ALL_SCENES.length]?.id ?? "",
    });
  };
  return (
    <div className="ocio-scene">
      <video src={source} muted loop playsInline preload="metadata" ref={videoRef}></video>
      <div className="ocio-scene-chips">
        <span className="ocio-chip">
          {scene?.set.name} · {scene?.name}
        </span>
        {scene?.nightVideo ? (
          <button
            type="button"
            className="ocio-chip"
            data-ocio-night=""
            aria-pressed={isNight}
            onClick={() => setMusic({ night: !isNight })}
          >
            Noche
          </button>
        ) : null}
        {scene?.weatherVideo ? (
          <button
            type="button"
            className="ocio-chip"
            data-ocio-weather=""
            aria-pressed={isWeather}
            onClick={() => setMusic({ weather: !isWeather })}
          >
            {weatherWord(scene.weatherKind)}
          </button>
        ) : null}
      </div>
      <div className="ocio-scene-nav">
        <button
          type="button"
          className="ocio-chip"
          data-ocio-scene-step="-1"
          aria-label="Escena anterior"
          onClick={() => stepScene(-1)}
        >
          ‹
        </button>
        <button
          type="button"
          className="ocio-chip"
          data-ocio-scene-step="1"
          aria-label="Escena siguiente"
          onClick={() => stepScene(1)}
        >
          ›
        </button>
      </div>
    </div>
  );
};

// Música: Lofito playlists, YouTube stations, radio streams and offline noise, with Lofito scenes (looping video) and
// an ambience mixer. It keeps playing when you leave the surface.
export const MusicSurface = () => {
  const { music, isPlaying, setMusic } = useOcioStore(
    useShallow((state) => ({
      music: state.music,
      isPlaying: state.isPlaying,
      setMusic: state.setMusic,
    })),
  );
  const station = STATIONS.find((candidate) => candidate.id === music.stationId) ?? STATIONS[0];
  const scene = currentScene(music.sceneId);

  const stationList = STATION_GROUPS.map((group) => (
    <Fragment key={group}>
      <p className="ocio-group">{group}</p>
      {STATIONS.filter((candidate) => candidate.group === group).map((candidate) => (
        <button
          key={candidate.id}
          type="button"
          className="ocio-row"
          data-ocio-station={candidate.id}
          aria-current={candidate.id === station?.id}
          onClick={() => {
            setMusic({ stationId: candidate.id, track: 0 });
            play();
          }}
        >
          <span
            className={`ocio-row-dot${candidate.id === station?.id && isPlaying ? " is-on" : ""}`}
          ></span>
          <span>
            <b>{candidate.name}</b>
            <small>{candidate.note}</small>
          </span>
          {candidate.blocked ? <span className="ocio-row-tag">↗</span> : null}
        </button>
      ))}
    </Fragment>
  ));
  const sceneList = LOFITO_SETS.map((set) => (
    <Fragment key={set.id}>
      <p className="ocio-group">
        {set.name}
        <button
          type="button"
          className="ocio-mini"
          data-ocio-set-mix={set.id}
          onClick={() => applySetMix(set.id)}
        >
          Su ambiente
        </button>
      </p>
      {set.scenes.map((setScene) => (
        <button
          key={setScene.id}
          type="button"
          className="ocio-row"
          data-ocio-scene={setScene.id}
          aria-current={setScene.id === music.sceneId}
          onClick={() => setMusic({ sceneId: setScene.id })}
        >
          <span className={`ocio-row-dot${setScene.id === music.sceneId ? " is-on" : ""}`}></span>
          <span>
            <b>{setScene.name}</b>
            <small>
              {setScene.nightVideo ? "Día y noche" : "Día"}
              {setScene.weatherVideo ? " · clima" : ""}
            </small>
          </span>
        </button>
      ))}
    </Fragment>
  ));
  const mixer = (
    <>
      <div className="ocio-mixer-actions">
        <button
          type="button"
          className="ocio-mini"
          data-ocio-set-mix={scene?.set.id}
          onClick={() => applySetMix(scene?.set.id ?? null)}
        >
          Ambiente de {scene?.set.name}
        </button>
        <button
          type="button"
          className="ocio-mini"
          data-ocio-mix-stop=""
          onClick={() => applySetMix(null)}
        >
          Parar todo
        </button>
      </div>
      {LOFITO_EFFECTS.map((effect) => (
        <div className="ocio-mix" key={effect.id}>
          <span>{effect.name}</span>
          <input
            type="range"
            min="0"
            max="100"
            step="5"
            value={music.effects[effect.id] ?? 0}
            data-ocio-effect={effect.id}
            aria-label={effect.name}
            onChange={(event) => setEffect(effect.id, Number(event.target.value))}
          />
        </div>
      ))}
    </>
  );

  return (
    <div className="surface-ocio surface-music" id="surface-music">
      <Scene
        key={sceneVideo(scene, music.night, music.weather)}
        scene={scene}
        isNight={music.night}
        isWeather={music.weather}
      />
      <div className="ocio-now">
        <span className={`ocio-eq${isPlaying ? " is-on" : ""}`} aria-hidden="true">
          <i></i>
          <i></i>
          <i></i>
          <i></i>
        </span>
        <div>
          <b>{station ? stationLabel(station, music.track) : ""}</b>
          <small>
            {isPlaying ? "Sonando" : "En pausa"} · {station?.note}
          </small>
        </div>
        <div className="ocio-ctrls">
          <button
            type="button"
            className="ocio-btn"
            data-ocio-prev=""
            aria-label="Anterior"
            onClick={() => nextStation(-1)}
          >
            <svg viewBox="0 0 24 24">
              <path d="M18 5v14l-9-7zM7 5v14"></path>
            </svg>
          </button>
          <button
            type="button"
            className="ocio-btn is-play"
            data-ocio-toggle=""
            aria-label={isPlaying ? "Pausa" : "Reproducir"}
            onClick={togglePlay}
          >
            <svg viewBox="0 0 24 24">
              {isPlaying ? (
                <path d="M8 5h3v14H8zM13 5h3v14h-3z" className="fill"></path>
              ) : (
                <path d="M8 5v14l11-7z" className="fill"></path>
              )}
            </svg>
          </button>
          <button
            type="button"
            className="ocio-btn"
            data-ocio-next=""
            aria-label="Siguiente"
            onClick={() => nextStation(1)}
          >
            <svg viewBox="0 0 24 24">
              <path d="M6 5v14l9-7zM17 5v14"></path>
            </svg>
          </button>
        </div>
      </div>
      <label className="ocio-slider">
        <span>Volumen</span>
        <input
          type="range"
          min="0"
          max="100"
          step="1"
          value={music.volume}
          data-ocio-volume=""
          onChange={(event) => {
            setMusic({ volume: Number(event.target.value) });
            applyVolume();
          }}
        />
        <output>{music.volume}%</output>
      </label>
      <label className="ocio-slider">
        <span>Lluvia</span>
        <input
          type="range"
          min="0"
          max="100"
          step="1"
          value={music.rain}
          data-ocio-rain=""
          onChange={(event) => {
            setMusic({ rain: Number(event.target.value) });
            applyRain();
          }}
        />
        <output>{music.rain}%</output>
      </label>
      <div className="ocio-tabs" role="tablist">
        {MUSIC_TABS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            data-ocio-tab={id}
            aria-selected={music.tab === id}
            onClick={() => isMusicTab(id) && setMusic({ tab: id })}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="ocio-list">
        {music.tab === "stations" ? stationList : music.tab === "scenes" ? sceneList : mixer}
      </div>
    </div>
  );
};
