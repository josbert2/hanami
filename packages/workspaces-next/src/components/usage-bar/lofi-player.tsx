import { queryOptions, useQuery } from "@tanstack/react-query";
import { type RefObject, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { apiRequest } from "@/api/client";
import "@/styles/lofi-player.css";

// Mini reproductor lofi en la barra de uso, con lo de Lofito (GET /api/lofi, ~/dev/lofitoapp/lofi-resources): las
// pistas por ánimo (chill, jazzy, sleepy) y las escenas en video (día, noche y con lluvia). Clic en la miniatura o el
// nombre abre el reproductor grande: la escena de fondo y ondas que se mueven con la música (Web Audio, AnalyserNode).

interface LofiMood {
  id: string;
  tracks: string[];
}
interface LofiScene {
  id: string;
  variants: string[];
  thumbnail: string | null;
}
interface LofiCatalog {
  moods: LofiMood[];
  scenes: LofiScene[];
}

const MOOD_KEY = "lens-lofi-mood";
const VOLUME_KEY = "lens-lofi-volume";
const SCENE_KEY = "lens-lofi-scene";
const NIGHT_KEY = "lens-lofi-night";
const RAIN_KEY = "lens-lofi-rain";
const MOOD_LABELS: Record<string, string> = { chill: "Chill", jazzy: "Jazzy", sleepy: "Sleepy" };

const lofiQuery = queryOptions({ queryKey: ["lofi"], queryFn: ({ signal }) => apiRequest<LofiCatalog>("/lofi", { signal }), staleTime: Infinity });

const randomIndex = (count: number, not: number) => (count < 2 ? 0 : (not + 1 + Math.floor(Math.random() * (count - 1))) % count);
const clock = (seconds: number) => (Number.isFinite(seconds) ? `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}` : "0:00");
const sceneLabel = (id: string) => id.replaceAll("-", " ").replace(/^./, (first) => first.toUpperCase());
// Sin elegir, de noche entre las 19 y las 7.
const isNightNow = () => {
  const hour = new Date().getHours();
  return hour >= 19 || hour < 7;
};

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

// Lo que suena, por bandas: el analizador se crea al primer play (el navegador no deja antes) y se queda pegado al
// <audio> (un elemento solo puede tener una fuente). Sin él, las ondas respiran solas en silencio.
const useAnalyser = (audioRef: RefObject<HTMLAudioElement | null>) => {
  const analyser = useRef<AnalyserNode | null>(null);
  const context = useRef<AudioContext | null>(null);
  const connect = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!context.current) {
      try {
        context.current = new AudioContext();
        const node = context.current.createAnalyser();
        node.fftSize = 256;
        node.smoothingTimeConstant = 0.82;
        context.current.createMediaElementSource(audio).connect(node);
        node.connect(context.current.destination);
        analyser.current = node;
      } catch {
        analyser.current = null;
      }
    }
    if (context.current?.state === "suspended") void context.current.resume();
  };
  return { analyser, connect };
};

const usePrefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Ondas: tres capas que suben con los graves, los medios y los agudos, y se deforman con el espectro. En la barra,
// cinco barritas con la misma señal.
const LofiWaves = ({ analyser, isPlaying, variant }: { analyser: RefObject<AnalyserNode | null>; isPlaying: boolean; variant: "big" | "mini" }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduced = usePrefersReducedMotion();
  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const data = new Uint8Array(128);
    const smooth = [0, 0, 0];
    let frame = 0;
    let start = performance.now();
    const draw = (now: number) => {
      const ratio = window.devicePixelRatio || 1;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);
      const node = analyser.current;
      if (node && isPlaying) node.getByteFrequencyData(data);
      else data.fill(0);
      const band = (from: number, to: number) => {
        let sum = 0;
        for (let index = from; index < to; index += 1) sum += data[index] ?? 0;
        return sum / (to - from) / 255;
      };
      const bands = [band(1, 8), band(8, 32), band(32, 80)];
      bands.forEach((value, index) => {
        smooth[index] = smooth[index]! + (value - smooth[index]!) * 0.25;
      });
      const time = reduced ? 0 : (now - start) / 1000;
      if (variant === "mini") {
        const bars = 5;
        const gap = 1.5;
        const barWidth = (width - gap * (bars - 1)) / bars;
        for (let index = 0; index < bars; index += 1) {
          const level = isPlaying ? Math.max(0.18, band(2 + index * 10, 10 + index * 12)) : 0.2;
          const barHeight = Math.max(2, level * height);
          context.fillStyle = isPlaying ? "#c6f432" : "rgba(245, 245, 244, 0.35)";
          context.beginPath();
          context.roundRect(index * (barWidth + gap), height - barHeight, barWidth, barHeight, 1);
          context.fill();
        }
      } else {
        const layers = [
          { energy: smooth[0]!, base: 0.72, amp: 0.22, freq: 1.2, speed: 0.5, color: "rgba(198, 244, 50, 0.2)" },
          { energy: smooth[1]!, base: 0.78, amp: 0.18, freq: 2.1, speed: -0.8, color: "rgba(245, 245, 244, 0.1)" },
          { energy: smooth[2]!, base: 0.84, amp: 0.14, freq: 3.4, speed: 1.1, color: "rgba(198, 244, 50, 0.12)" },
        ];
        for (const [layerIndex, layer] of layers.entries()) {
          const amplitude = height * layer.amp * (0.12 + Math.min(1, layer.energy * 1.2));
          context.beginPath();
          context.moveTo(0, height);
          const steps = 96;
          for (let step = 0; step <= steps; step += 1) {
            const x = (step / steps) * width;
            const spectrum = (data[Math.floor((step / steps) * 64) + layerIndex * 8] ?? 0) / 255;
            const wave = Math.sin((step / steps) * Math.PI * 2 * layer.freq + time * layer.speed + layerIndex) * 0.6 + Math.sin((step / steps) * Math.PI * 5 + time * layer.speed * 1.7) * 0.25;
            context.lineTo(x, height * layer.base - amplitude * wave - spectrum * height * 0.18 * (0.4 + layer.energy));
          }
          context.lineTo(width, height);
          context.closePath();
          context.fillStyle = layer.color;
          context.fill();
        }
      }
      frame = requestAnimationFrame(draw);
    };
    start = performance.now();
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [analyser, isPlaying, variant, reduced]);
  return <canvas ref={canvasRef} className={`lofi-waves is-${variant}`} aria-hidden="true" />;
};

export const LofiPlayer = () => {
  const catalog = useQuery(lofiQuery).data;
  const moods = catalog?.moods ?? [];
  const scenes = catalog?.scenes ?? [];
  const audioRef = useRef<HTMLAudioElement>(null);
  const { analyser, connect } = useAnalyser(audioRef);
  const [moodId, setMoodId] = useState(() => localStorage.getItem(MOOD_KEY) ?? "chill");
  const [sceneId, setSceneId] = useState(() => localStorage.getItem(SCENE_KEY) ?? "cozy-studio");
  const [isNight, setIsNight] = useState(() => (localStorage.getItem(NIGHT_KEY) ? localStorage.getItem(NIGHT_KEY) === "1" : isNightNow()));
  const [isRain, setIsRain] = useState(() => localStorage.getItem(RAIN_KEY) === "1");
  const [index, setIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(() => Number(localStorage.getItem(VOLUME_KEY) ?? 0.5));
  const [isOpen, setIsOpen] = useState(false);
  const [time, setTime] = useState({ at: 0, total: 0 });
  const history = useRef<number[]>([]);
  const mood = moods.find((candidate) => candidate.id === moodId) ?? moods[0];
  const track = mood?.tracks[index % mood.tracks.length];
  const scene = scenes.find((candidate) => candidate.id === sceneId) ?? scenes[0];
  const wanted = `${isNight ? "night" : "day"}${isRain ? "-rain" : ""}`;
  const variant = scene?.variants.includes(wanted) ? wanted : scene?.variants[0];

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
  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      connect();
      void audio.play().then(
        () => setIsPlaying(true),
        () => setIsPlaying(false),
      );
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  };
  const pickMood = (id: string) => {
    const nextMood = moods.find((candidate) => candidate.id === id);
    if (!nextMood || nextMood === mood) return;
    localStorage.setItem(MOOD_KEY, nextMood.id);
    history.current = [];
    setMoodId(nextMood.id);
    setIndex(Math.floor(Math.random() * nextMood.tracks.length));
  };
  const pickScene = (id: string) => {
    localStorage.setItem(SCENE_KEY, id);
    setSceneId(id);
  };
  const flip = (key: string, value: boolean, set: (next: boolean) => void) => {
    localStorage.setItem(key, value ? "1" : "0");
    set(value);
  };
  const number = track.replace(/\.mp3$/, "").split("_").at(-1);
  const label = MOOD_LABELS[mood.id] ?? mood.id;
  const thumbnailUrl = scene?.thumbnail ? `/api/lofi/miniatura/${scene.thumbnail}` : null;

  return (
    <div className="lofi-player" data-playing={isPlaying || undefined}>
      <audio ref={audioRef} src={`/api/lofi/${mood.id}/${track}`} preload="none" onEnded={next} onPause={() => setIsPlaying(false)} onPlay={() => setIsPlaying(true)} onTimeUpdate={(event) => setTime({ at: event.currentTarget.currentTime, total: event.currentTarget.duration })} onLoadedMetadata={(event) => setTime({ at: 0, total: event.currentTarget.duration })} />
      {thumbnailUrl ? (
        <button type="button" className="lofi-thumb" title="Abrir el reproductor" aria-label="Abrir el reproductor" onClick={() => setIsOpen(!isOpen)}>
          <img src={thumbnailUrl} alt="" draggable={false} />
        </button>
      ) : null}
      <button type="button" className="lofi-btn" aria-label={isPlaying ? "Pausar lofi" : "Poner lofi"} title={isPlaying ? "Pausar" : "Poner lofi"} onClick={toggle}>
        <PlayIcon isPlaying={isPlaying} />
      </button>
      <LofiWaves analyser={analyser} isPlaying={isPlaying} variant="mini" />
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
                {scene && variant ? <video key={`${scene.id}/${variant}`} className="lofi-modal-bg" src={`/api/lofi/escena/${scene.id}/${variant}.mp4`} poster={thumbnailUrl ?? undefined} autoPlay muted loop playsInline /> : null}
                <div className="lofi-modal-shade" aria-hidden="true" />
                <LofiWaves analyser={analyser} isPlaying={isPlaying} variant="big" />
                <div className="lofi-modal-top">
                  <div className="lofi-modal-seg" role="radiogroup" aria-label="Ánimo">
                    {moods.map((candidate) => (
                      <button key={candidate.id} type="button" role="radio" aria-checked={candidate === mood} onClick={() => pickMood(candidate.id)}>
                        {MOOD_LABELS[candidate.id] ?? candidate.id}
                      </button>
                    ))}
                  </div>
                  <div className="lofi-modal-seg">
                    <button type="button" aria-pressed={!isNight} title="De día" onClick={() => flip(NIGHT_KEY, false, setIsNight)}>
                      Día
                    </button>
                    <button type="button" aria-pressed={isNight} title="De noche" onClick={() => flip(NIGHT_KEY, true, setIsNight)}>
                      Noche
                    </button>
                    <button type="button" aria-pressed={isRain} title="Con lluvia" onClick={() => flip(RAIN_KEY, !isRain, setIsRain)}>
                      Lluvia
                    </button>
                  </div>
                  <button type="button" className="lofi-modal-close" aria-label="Cerrar" onClick={() => setIsOpen(false)}>
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="m6 6 12 12M18 6 6 18" />
                    </svg>
                  </button>
                </div>
                <div className="lofi-modal-body">
                  <div className="lofi-modal-head">
                    <div>
                      <p className="lofi-modal-scene">{scene ? sceneLabel(scene.id) : ""}</p>
                      <h2>
                        {label} <span>#{number}</span>
                      </h2>
                    </div>
                    <div className="lofi-modal-scenes" role="radiogroup" aria-label="Escena">
                      {scenes.map((candidate) => (
                        <button key={candidate.id} type="button" role="radio" aria-checked={candidate === scene} title={sceneLabel(candidate.id)} onClick={() => pickScene(candidate.id)}>
                          {candidate.thumbnail ? <img src={`/api/lofi/miniatura/${candidate.thumbnail}`} alt="" loading="lazy" draggable={false} /> : sceneLabel(candidate.id)}
                        </button>
                      ))}
                    </div>
                  </div>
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
