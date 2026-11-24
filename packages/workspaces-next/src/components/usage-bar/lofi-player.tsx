import { queryOptions, useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { apiRequest } from "@/api/client";
import { CHAT_BACKDROPS_MINECRAFT } from "@/components/settings/appearance/appearance-constants";
import "@/styles/lofi-player.css";

// Mini reproductor lofi en la barra de uso: las pistas de Lofito (GET /api/lofi, ~/dev/lofitoapp/lofi-resources),
// por ánimo (chill, jazzy, sleepy). Play/pausa, siguiente, cambiar de ánimo y volumen; recuerda ánimo y volumen.
// Clic en el nombre abre el reproductor grande, con un fondo ASCII de Minecraft (public/backdrops) por pista.

interface LofiMood {
  id: string;
  tracks: string[];
}

const MOOD_KEY = "lens-lofi-mood";
const VOLUME_KEY = "lens-lofi-volume";
const MOOD_LABELS: Record<string, string> = { chill: "Chill", jazzy: "Jazzy", sleepy: "Sleepy" };

const lofiQuery = queryOptions({ queryKey: ["lofi"], queryFn: ({ signal }) => apiRequest<LofiMood[]>("/lofi", { signal }), staleTime: Infinity });

const BACKDROPS = CHAT_BACKDROPS_MINECRAFT;
// Cada pista con su fondo fijo: un hash de su nombre («jazzy_19.mp3»).
const backdropOf = (track: string) => BACKDROPS[[...track].reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) >>> 0, 7) % BACKDROPS.length]!;
const clock = (seconds: number) => (Number.isFinite(seconds) ? `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}` : "0:00");

const PlayIcon = ({ isPlaying }: { isPlaying: boolean }) =>
  isPlaying ? (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="7" y="5" width="3.5" height="14" rx="1" />
      <rect x="13.5" y="5" width="3.5" height="14" rx="1" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.2-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" />
    </svg>
  );
const NextIcon = ({ back }: { back?: boolean }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" style={back ? { transform: "scaleX(-1)" } : undefined}>
    <path d="M5 6.2v11.6a.8.8 0 0 0 1.25.66L14.5 12.7a.8.8 0 0 0 0-1.32L6.25 5.54A.8.8 0 0 0 5 6.2Z" />
    <rect x="16" y="5.5" width="3" height="13" rx="1" />
  </svg>
);

const randomIndex = (count: number, not: number) => (count < 2 ? 0 : (not + 1 + Math.floor(Math.random() * (count - 1))) % count);

export const LofiPlayer = () => {
  const moods = useQuery(lofiQuery).data ?? [];
  const audioRef = useRef<HTMLAudioElement>(null);
  const [moodId, setMoodId] = useState(() => localStorage.getItem(MOOD_KEY) ?? "chill");
  const [index, setIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(() => Number(localStorage.getItem(VOLUME_KEY) ?? 0.5));
  const [isOpen, setIsOpen] = useState(false);
  const [time, setTime] = useState({ at: 0, total: 0 });
  const history = useRef<number[]>([]);
  const mood = moods.find((candidate) => candidate.id === moodId) ?? moods[0];
  const track = mood?.tracks[index % mood.tracks.length];

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
    localStorage.setItem(VOLUME_KEY, String(volume));
  }, [volume]);
  // Al cambiar de pista sigue sonando si ya sonaba.
  useEffect(() => {
    if (isPlaying) void audioRef.current?.play().catch(() => setIsPlaying(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track]);

  useEffect(() => {
    if (!isOpen) return;
    const close = (event: KeyboardEvent) => event.key === "Escape" && setIsOpen(false);
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [isOpen]);

  if (!mood || !track) return null;
  const next = () =>
    setIndex((current) => {
      history.current = [...history.current.slice(-20), current];
      return randomIndex(mood.tracks.length, current);
    });
  // Atrás: al principio de la pista si ya avanzó, si no la anterior que sonó.
  const previous = () => {
    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) audio.currentTime = 0;
    else if (history.current.length) setIndex(history.current.pop()!);
  };
  const pickMood = (id: string) => {
    const nextMood = moods.find((candidate) => candidate.id === id);
    if (!nextMood || nextMood === mood) return;
    localStorage.setItem(MOOD_KEY, nextMood.id);
    history.current = [];
    setMoodId(nextMood.id);
    setIndex(Math.floor(Math.random() * nextMood.tracks.length));
  };
  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) void audio.play().then(() => setIsPlaying(true), () => setIsPlaying(false));
    else {
      audio.pause();
      setIsPlaying(false);
    }
  };
  const number = track.replace(/\.mp3$/, "").split("_").at(-1);
  const backdrop = backdropOf(track);
  const label = MOOD_LABELS[mood.id] ?? mood.id;

  return (
    <div className="lofi-player" data-playing={isPlaying || undefined}>
      <audio ref={audioRef} src={`/api/lofi/${mood.id}/${track}`} preload="none" onEnded={next} onPause={() => setIsPlaying(false)} onPlay={() => setIsPlaying(true)} onTimeUpdate={(event) => setTime({ at: event.currentTarget.currentTime, total: event.currentTarget.duration })} onLoadedMetadata={(event) => setTime({ at: 0, total: event.currentTarget.duration })} />
      <button type="button" className="lofi-btn" aria-label={isPlaying ? "Pausar lofi" : "Poner lofi"} title={isPlaying ? "Pausar" : "Poner lofi"} onClick={toggle}>
        <PlayIcon isPlaying={isPlaying} />
      </button>
      <span className="lofi-eq" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <button type="button" className="lofi-mood" title="Abrir el reproductor" aria-haspopup="dialog" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
        {label} <em>#{number}</em>
      </button>
      <button type="button" className="lofi-btn" aria-label="Siguiente pista" title="Siguiente" onClick={next}>
        <NextIcon />
      </button>
      {isOpen
        ? createPortal(
            <div className="lofi-modal-scrim" onPointerDown={(event) => event.target === event.currentTarget && setIsOpen(false)}>
              <div className="lofi-modal" role="dialog" aria-label="Lofi" data-playing={isPlaying || undefined}>
                <img key={backdrop.id} className="lofi-modal-bg" src={`/backdrops/${backdrop.id}.avif`} alt="" draggable={false} />
                <div className="lofi-modal-shade" aria-hidden="true" />
                <button type="button" className="lofi-modal-close" aria-label="Cerrar" onClick={() => setIsOpen(false)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="m6 6 12 12M18 6 6 18" />
                  </svg>
                </button>
                <div className="lofi-modal-moods" role="radiogroup" aria-label="Ánimo">
                  {moods.map((candidate) => (
                    <button key={candidate.id} type="button" role="radio" aria-checked={candidate === mood} onClick={() => pickMood(candidate.id)}>
                      {MOOD_LABELS[candidate.id] ?? candidate.id}
                    </button>
                  ))}
                </div>
                <div className="lofi-modal-body">
                  <p className="lofi-modal-scene">{backdrop.label}</p>
                  <h2>
                    {label} <span>#{number}</span>
                  </h2>
                  <input
                    className="lofi-modal-seek"
                    type="range"
                    min={0}
                    max={time.total || 1}
                    step={1}
                    value={time.at}
                    aria-label="Posición"
                    style={{ "--seek": `${time.total ? (time.at / time.total) * 100 : 0}%` }}
                    onChange={(event) => {
                      if (audioRef.current) audioRef.current.currentTime = Number(event.target.value);
                    }}
                  />
                  <div className="lofi-modal-times">
                    <span>{clock(time.at)}</span>
                    <span>{clock(time.total)}</span>
                  </div>
                  <div className="lofi-modal-controls">
                    <button type="button" aria-label="Anterior" onClick={previous}>
                      <NextIcon back />
                    </button>
                    <button type="button" className="is-play" aria-label={isPlaying ? "Pausar" : "Reproducir"} onClick={toggle}>
                      <PlayIcon isPlaying={isPlaying} />
                    </button>
                    <button type="button" aria-label="Siguiente" onClick={next}>
                      <NextIcon />
                    </button>
                  </div>
                  <label className="lofi-modal-volume">
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5Z" />
                      <path d="M15.5 9a4 4 0 0 1 0 6" />
                    </svg>
                    <input type="range" min={0} max={1} step={0.05} value={volume} aria-label="Volumen" onChange={(event) => setVolume(Number(event.target.value))} />
                  </label>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
      <input className="lofi-volume" type="range" min={0} max={1} step={0.05} value={volume} aria-label="Volumen" title={`Volumen ${Math.round(volume * 100)}%`} onChange={(event) => setVolume(Number(event.target.value))} />
    </div>
  );
};
