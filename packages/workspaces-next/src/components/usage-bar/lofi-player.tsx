import { queryOptions, useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { apiRequest } from "@/api/client";
import "@/styles/lofi-player.css";

// Mini reproductor lofi en la barra de uso: las pistas de Lofito (GET /api/lofi, ~/dev/lofitoapp/lofi-resources),
// por ánimo (chill, jazzy, sleepy). Play/pausa, siguiente, cambiar de ánimo y volumen; recuerda ánimo y volumen.

interface LofiMood {
  id: string;
  tracks: string[];
}

const MOOD_KEY = "lens-lofi-mood";
const VOLUME_KEY = "lens-lofi-volume";
const MOOD_LABELS: Record<string, string> = { chill: "Chill", jazzy: "Jazzy", sleepy: "Sleepy" };

const lofiQuery = queryOptions({ queryKey: ["lofi"], queryFn: ({ signal }) => apiRequest<LofiMood[]>("/lofi", { signal }), staleTime: Infinity });

const randomIndex = (count: number, not: number) => (count < 2 ? 0 : (not + 1 + Math.floor(Math.random() * (count - 1))) % count);

export const LofiPlayer = () => {
  const moods = useQuery(lofiQuery).data ?? [];
  const audioRef = useRef<HTMLAudioElement>(null);
  const [moodId, setMoodId] = useState(() => localStorage.getItem(MOOD_KEY) ?? "chill");
  const [index, setIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(() => Number(localStorage.getItem(VOLUME_KEY) ?? 0.5));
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

  if (!mood || !track) return null;
  const next = () => setIndex((current) => randomIndex(mood.tracks.length, current));
  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) void audio.play().then(() => setIsPlaying(true), () => setIsPlaying(false));
    else {
      audio.pause();
      setIsPlaying(false);
    }
  };
  const cycleMood = () => {
    const nextMood = moods[(moods.indexOf(mood) + 1) % moods.length]!;
    localStorage.setItem(MOOD_KEY, nextMood.id);
    setMoodId(nextMood.id);
    setIndex(Math.floor(Math.random() * nextMood.tracks.length));
  };
  const number = track.replace(/\.mp3$/, "").split("_").at(-1);

  return (
    <div className="lofi-player" data-playing={isPlaying || undefined}>
      <audio ref={audioRef} src={`/api/lofi/${mood.id}/${track}`} preload="none" onEnded={next} onPause={() => setIsPlaying(false)} onPlay={() => setIsPlaying(true)} />
      <button type="button" className="lofi-btn" aria-label={isPlaying ? "Pausar lofi" : "Poner lofi"} title={isPlaying ? "Pausar" : "Poner lofi"} onClick={toggle}>
        {isPlaying ? (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="7" y="5" width="3.5" height="14" rx="1" />
            <rect x="13.5" y="5" width="3.5" height="14" rx="1" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.2-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" />
          </svg>
        )}
      </button>
      <span className="lofi-eq" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <button type="button" className="lofi-mood" title="Cambiar de ánimo" onClick={cycleMood}>
        {MOOD_LABELS[mood.id] ?? mood.id} <em>#{number}</em>
      </button>
      <button type="button" className="lofi-btn" aria-label="Siguiente pista" title="Siguiente" onClick={next}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 6.2v11.6a.8.8 0 0 0 1.25.66L14.5 12.7a.8.8 0 0 0 0-1.32L6.25 5.54A.8.8 0 0 0 5 6.2Z" />
          <rect x="16" y="5.5" width="3" height="13" rx="1" />
        </svg>
      </button>
      <input className="lofi-volume" type="range" min={0} max={1} step={0.05} value={volume} aria-label="Volumen" title={`Volumen ${Math.round(volume * 100)}%`} onChange={(event) => setVolume(Number(event.target.value))} />
    </div>
  );
};
