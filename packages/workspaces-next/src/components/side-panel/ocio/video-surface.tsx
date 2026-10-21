import { memo, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { VIDEO_LABEL_COLORS, VIDEO_RESUME_MIN_S, YOUTUBE_LISTEN_RETRY_MS } from "./ocio-constants";
import { useOcioStore, type VideoPlayerSnapshot } from "./ocio-store";
import {
  flushPosition,
  formatClock,
  openVideo,
  parseVideo,
  positionKey,
  rebuildPlayer,
  rememberPosition,
} from "./video-player";

const youtubeSource = ({ video, isAutoplay, resumeAt, isMuted, isLooping }: VideoPlayerSnapshot) =>
  `https://www.youtube.com/embed/${video?.id}?autoplay=${isAutoplay ? 1 : 0}&rel=0&enablejsapi=1${resumeAt ? `&start=${resumeAt}` : ""}${isMuted ? "&mute=1" : ""}${isLooping ? `&loop=1&playlist=${video?.id}` : ""}&origin=${encodeURIComponent(location.origin)}`;
const vimeoSource = ({ video, isAutoplay, resumeAt, isMuted, isLooping }: VideoPlayerSnapshot) =>
  `https://player.vimeo.com/video/${video?.id}?autoplay=${isAutoplay ? 1 : 0}${isMuted ? "&muted=1" : ""}${isLooping ? "&loop=1" : ""}${resumeAt ? `#t=${resumeAt}s` : ""}`;

// YouTube reports the time over postMessage once asked to; a .mp4 says it itself.
const listenToYoutube = (iframe: HTMLIFrameElement) => {
  const listen = () =>
    iframe.contentWindow?.postMessage(
      JSON.stringify({ event: "listening", id: 1, channel: "widget" }),
      "https://www.youtube.com",
    );
  listen();
  window.setTimeout(listen, YOUTUBE_LISTEN_RETRY_MS);
};

// Modo lite: an idle YouTube or Vimeo iframe keeps its whole player loaded, so it waits as a cover until you press play.
const PlayerCover = ({ video }: { video: NonNullable<VideoPlayerSnapshot["video"]> }) => (
  <div className="ocio-player is-cover">
    <button type="button" className="ocio-cover" aria-label="Cargar el video" onClick={() => rebuildPlayer(true)}>
      {video.kind === "youtube" ? <img src={`https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`} alt="" loading="lazy" /> : null}
      <span className="ocio-cover-play" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="22" height="22">
          <path d="M8 5v14l11-7z" fill="currentColor"></path>
        </svg>
      </span>
    </button>
  </div>
);

const Player = memo(({ snapshot }: { snapshot: VideoPlayerSnapshot }) => {
  const { video } = snapshot;
  // Decided when the player is built (it remounts on each rebuild): turning lite on never cuts a video you started
  // from YouTube's own button.
  const [isCover] = useState(() => useAppearanceStore.getState().values.lite === "on" && !snapshot.isAutoplay);
  if (video && video.kind !== "file" && isCover) return <PlayerCover video={video} />;
  if (!video)
    return (
      <div className="ocio-player is-empty">
        <span>Pega arriba un link de YouTube, Vimeo o un .mp4</span>
      </div>
    );
  const currentUrl = () => useOcioStore.getState().video.url;
  if (video.kind === "youtube")
    return (
      <div className="ocio-player">
        <iframe
          src={youtubeSource(snapshot)}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          title="Video de YouTube"
          onLoad={(event) => listenToYoutube(event.currentTarget)}
        ></iframe>
      </div>
    );
  if (video.kind === "vimeo")
    return (
      <div className="ocio-player">
        <iframe
          src={vimeoSource(snapshot)}
          allow="autoplay; fullscreen; picture-in-picture"
          allowFullScreen
          title="Video de Vimeo"
        ></iframe>
      </div>
    );
  return (
    <div className="ocio-player">
      <video
        src={`${video.url}${snapshot.resumeAt ? `#t=${snapshot.resumeAt}` : ""}`}
        controls
        autoPlay={snapshot.isAutoplay}
        playsInline
        muted={snapshot.isMuted}
        loop={snapshot.isLooping}
        onTimeUpdate={(event) =>
          rememberPosition(
            currentUrl(),
            event.currentTarget.currentTime,
            event.currentTarget.duration,
          )
        }
        onPause={(event) => {
          flushPosition();
          rememberPosition(
            currentUrl(),
            event.currentTarget.currentTime,
            event.currentTarget.duration,
          );
        }}
      ></video>
    </div>
  );
});

// Video: plays a YouTube, Vimeo or MP4 link, remembers where you were in each one and keeps the ones you watched.
export const VideoSurface = () => {
  const { video, player, videoLabelFilter, setVideo } = useOcioStore(
    useShallow((state) => ({
      video: state.video,
      player: state.player,
      videoLabelFilter: state.videoLabelFilter,
      setVideo: state.setVideo,
    })),
  );
  const urlRef = useRef<HTMLInputElement>(null);
  const parsed = parseVideo(video.url);
  const labels = [
    ...new Set(
      video.history.filter((entry) => entry.labelState === "done").map((entry) => entry.label),
    ),
  ];
  const setFilter = (label: string | null) => useOcioStore.setState({ videoLabelFilter: label });
  const toggleFlag = (flag: "muted" | "loop") => {
    setVideo({ [flag]: !video[flag] });
    rebuildPlayer(false);
  };

  return (
    <div
      className={`surface-ocio surface-video${video.clean ? " is-clean" : ""}`}
      id="surface-video"
    >
      <form
        className="ocio-url"
        data-ocio-video-form=""
        onSubmit={(event) => {
          event.preventDefault();
          openVideo(urlRef.current?.value ?? "");
        }}
      >
        <input
          key={video.url}
          type="url"
          placeholder="Link de YouTube, Vimeo o .mp4"
          defaultValue={video.url}
          data-ocio-video-url=""
          aria-label="Link del video"
          ref={urlRef}
        />
        <button type="submit">Ver</button>
      </form>
      <Player key={player.version} snapshot={player} />
      <button
        type="button"
        className="ocio-clean-exit"
        data-ocio-video-clean=""
        aria-label="Salir de la vista limpia"
        title="Salir de la vista limpia"
        onClick={() => setVideo({ clean: !video.clean })}
      >
        <svg viewBox="0 0 24 24" width="14" height="14">
          <path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M8 21H5a2 2 0 0 1-2-2v-3M16 21h3a2 2 0 0 0 2-2v-3"></path>
        </svg>
      </button>
      <div className="ocio-pills">
        <button
          type="button"
          className="ocio-pill"
          data-ocio-video-clean=""
          title="Solo el video, sin nada alrededor"
          onClick={() => setVideo({ clean: !video.clean })}
        >
          Vista limpia
        </button>
        <button
          type="button"
          className="ocio-pill"
          data-ocio-video-flag="muted"
          aria-pressed={video.muted}
          onClick={() => toggleFlag("muted")}
        >
          Sin sonido
        </button>
        <button
          type="button"
          className="ocio-pill"
          data-ocio-video-flag="loop"
          aria-pressed={video.loop}
          onClick={() => toggleFlag("loop")}
        >
          Repetir
        </button>
        {parsed && parsed.kind !== "file" ? (
          <a className="ocio-pill" href={parsed.url} target="_blank" rel="noopener">
            Abrir en {parsed.label} ↗
          </a>
        ) : null}
      </div>
      {video.history.length ? (
        <>
          <p className="ocio-group">Vistos</p>
          {labels.length >= 2 ? (
            <div className="ocio-pills ocio-video-filters">
              <button
                type="button"
                className="ocio-pill"
                data-ocio-video-label=""
                aria-pressed={!videoLabelFilter}
                onClick={() => setFilter(null)}
              >
                Todos
              </button>
              {labels.map((label) => (
                <button
                  key={label}
                  type="button"
                  className="ocio-pill"
                  data-ocio-video-label={label}
                  aria-pressed={videoLabelFilter === label}
                  onClick={() => setFilter(label || null)}
                >
                  {label}
                </button>
              ))}
            </div>
          ) : null}
          <div className="ocio-list">
            {video.history
              .filter((entry) => !videoLabelFilter || entry.label === videoLabelFilter)
              .map((entry) => {
                const position = video.positions[positionKey(entry.url)];
                const labelColor = VIDEO_LABEL_COLORS[entry.label];
                return (
                  <button
                    key={entry.url}
                    type="button"
                    className="ocio-row"
                    data-ocio-video-again={entry.url}
                    onClick={() => openVideo(entry.url)}
                  >
                    <span
                      className="ocio-thumb"
                      style={
                        entry.kind === "youtube"
                          ? {
                              backgroundImage: `url(https://i.ytimg.com/vi/${entry.id}/mqdefault.jpg)`,
                            }
                          : undefined
                      }
                    ></span>
                    <span>
                      <b>{entry.title || `${entry.source ?? entry.label} · ${entry.short}`}</b>
                      <small>
                        {entry.author ? `${entry.author} · ` : ""}
                        {position && position.time > VIDEO_RESUME_MIN_S
                          ? `quedaste en ${formatClock(position.time)} · `
                          : ""}
                        {new Date(entry.at).toLocaleString("es", {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </small>
                      {entry.labelState === "done" && labelColor ? (
                        <i className="ocio-video-label" style={{ "--label": labelColor }}>
                          {entry.label}
                        </i>
                      ) : entry.labelState === "pending" ? (
                        <i className="ocio-video-label is-pending">Etiquetando…</i>
                      ) : null}
                    </span>
                  </button>
                );
              })}
          </div>
        </>
      ) : null}
    </div>
  );
};
