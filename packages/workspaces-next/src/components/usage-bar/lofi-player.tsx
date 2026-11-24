import { queryOptions, useQuery } from "@tanstack/react-query";
import { type RefObject, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Bird, Campfire, Car, CloudLightning, CloudRain, Fan, Fish, Flame, Keyboard, Leaf, Moon, Mountain, Planet, Sailboat, Snowflake, Umbrella, Users, Waves, Wind, Zap } from "kubai-icons-react";
import { apiRequest } from "@/api/client";
import "@/styles/lofi-player.css";

// Mini reproductor lofi en la barra de uso, con lo de Lofito (GET /api/lofi, ~/dev/lofitoapp/lofi-resources): las
// pistas por ánimo (chill, jazzy, sleepy) y sus escenas (tools/lofi-escenas.py → public/lofi). Clic en
// la miniatura o el nombre abre el reproductor grande: la escena de fondo y ondas que se mueven con la música (Web
// Audio, AnalyserNode).

interface LofiMood {
  id: string;
  tracks: string[];
}
interface LofiCatalog {
  moods: LofiMood[];
}

const MOOD_KEY = "lens-lofi-mood";
const VOLUME_KEY = "lens-lofi-volume";
const SCENE_KEY = "lens-lofi-scene";
const WAVE_KEY = "lens-lofi-wave";
const EFFECTS_KEY = "lens-lofi-efectos";
const MOOD_LABELS: Record<string, string> = { chill: "Chill", jazzy: "Jazzy", sleepy: "Sleepy" };

// Los sonidos de ambiente de Lofito (GET /api/lofi/efectos): cada uno con su ícono y nombre; suenan en loop encima
// de la música, con volumen propio.
const EFFECTS: Record<string, { label: string; Icon: typeof Bird }> = {
  "rain-city": { label: "Lluvia", Icon: Umbrella },
  "window-rain": { label: "Ventana", Icon: CloudRain },
  "rain-forest": { label: "Selva", Icon: Leaf },
  thunders: { label: "Truenos", Icon: Zap },
  "summer-storm": { label: "Tormenta", Icon: CloudLightning },
  wind: { label: "Viento", Icon: Wind },
  snow: { label: "Nieve", Icon: Snowflake },
  birds: { label: "Pájaros", Icon: Bird },
  "forest-night": { label: "Noche", Icon: Moon },
  river: { label: "Río", Icon: Mountain },
  ocean: { label: "Mar", Icon: Sailboat },
  waves: { label: "Olas", Icon: Waves },
  underwater: { label: "Bajo el agua", Icon: Fish },
  campfire: { label: "Fogata", Icon: Campfire },
  fireplace: { label: "Chimenea", Icon: Flame },
  "people-talk-inside": { label: "Café", Icon: Users },
  "city-traffic": { label: "Ciudad", Icon: Car },
  keyboard: { label: "Teclado", Icon: Keyboard },
  fan: { label: "Ventilador", Icon: Fan },
  deepspace: { label: "Espacio", Icon: Planet },
};
const effectsQuery = queryOptions({ queryKey: ["lofi", "efectos"], queryFn: ({ signal }) => apiRequest<string[]>("/lofi/efectos", { signal }), staleTime: Infinity });

// Temas de la onda del reproductor grande: el tono de cada capa (hsl sin alfa) y la forma.
type WaveShape = "ondas" | "barras" | "linea";
interface WaveTheme {
  id: string;
  label: string;
  hues: (time: number) => [string, string, string];
}
const WAVE_THEMES: WaveTheme[] = [
  { id: "lima", label: "Lima", hues: () => ["80 90% 58%", "60 10% 96%", "80 90% 58%"] },
  { id: "arcoiris", label: "Arcoíris", hues: (time) => [0, 1, 2].map((layer) => `${(time * 40 + layer * 120) % 360} 95% 62%`) as [string, string, string] },
  { id: "atardecer", label: "Atardecer", hues: () => ["18 95% 60%", "330 85% 66%", "45 100% 62%"] },
  { id: "oceano", label: "Océano", hues: () => ["195 95% 55%", "222 90% 68%", "170 80% 55%"] },
  { id: "aurora", label: "Aurora", hues: () => ["150 85% 55%", "270 80% 70%", "185 90% 60%"] },
  { id: "neon", label: "Neón", hues: () => ["310 100% 62%", "190 100% 55%", "280 100% 66%"] },
  { id: "mono", label: "Blanco", hues: () => ["0 0% 100%", "0 0% 100%", "0 0% 100%"] },
];
const WAVE_SHAPES: { id: WaveShape; label: string }[] = [
  { id: "ondas", label: "Ondas" },
  { id: "barras", label: "Barras" },
  { id: "linea", label: "Línea" },
];
const swatch = (theme: WaveTheme) => {
  const [a, b, c] = theme.id === "arcoiris" ? ["0 95% 62%", "120 95% 62%", "240 95% 62%"] : theme.hues(0);
  return `linear-gradient(135deg, hsl(${a}), hsl(${b}), hsl(${c}))`;
};
const readJson = <T,>(key: string, fallback: T): T => {
  try {
    return (JSON.parse(localStorage.getItem(key) ?? "") as T) ?? fallback;
  } catch {
    return fallback;
  }
};

const lofiQuery = queryOptions({ queryKey: ["lofi"], queryFn: ({ signal }) => apiRequest<LofiCatalog>("/lofi", { signal }), staleTime: Infinity });
// Las escenas que copió tools/lofi-escenas.py (su lista va en public/lofi/escenas.json).
const scenesQuery = queryOptions({
  queryKey: ["lofi", "escenas"],
  queryFn: async ({ signal }) => {
    const response = await fetch("/lofi/escenas.json", { signal });
    return response.ok ? ((await response.json()) as string[]) : [];
  },
  staleTime: Infinity,
});
const sceneUrl = (id: string) => `/lofi/${id}.webp`;
const sceneMiniUrl = (id: string) => `/lofi/${id}-mini.webp`;

const randomIndex = (count: number, not: number) => (count < 2 ? 0 : (not + 1 + Math.floor(Math.random() * (count - 1))) % count);
const clock = (seconds: number) => (Number.isFinite(seconds) ? `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}` : "0:00");
const sceneLabel = (id: string) => id.replaceAll("-", " ").replace(/^./, (first) => first.toUpperCase());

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
const LofiWaves = ({ analyser, isPlaying, variant, theme = WAVE_THEMES[0]!, shape = "ondas" }: { analyser: RefObject<AnalyserNode | null>; isPlaying: boolean; variant: "big" | "mini"; theme?: WaveTheme; shape?: WaveShape }) => {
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
          // Los agudos traen menos energía: más ganancia en las barritas de la derecha para que bailen todas.
          const level = isPlaying ? Math.min(1, Math.max(0.2, band(1 + index * 9, 8 + index * 11) * (1 + index * 0.7))) : 0.2;
          const barHeight = Math.max(2, level * height);
          // Arcoíris: cada barrita con su tono, que gira con el tiempo y se aviva con el volumen.
          context.fillStyle = isPlaying ? `hsl(${(time * 90 + index * 55) % 360} 95% ${55 + level * 20}%)` : "rgba(245, 245, 244, 0.35)";
          context.shadowColor = isPlaying ? context.fillStyle : "transparent";
          context.shadowBlur = isPlaying ? 4 : 0;
          context.beginPath();
          context.roundRect(index * (barWidth + gap), height - barHeight, barWidth, barHeight, 1);
          context.fill();
        }
      } else {
        const hues = theme.hues(time);
        if (shape === "barras") {
          // Barras del espectro, con el color de la capa que les toca con más ganancia en los agudos, que traen menos energía.
          const bars = 48;
          const gap = 3;
          const barWidth = (width - gap * (bars - 1)) / bars;
          for (let index = 0; index < bars; index += 1) {
            const level = isPlaying ? Math.min(1, ((data[2 + index] ?? 0) / 255) * (1 + index / bars)) : 0;
            const barHeight = Math.max(2, level * height * 0.55);
            context.fillStyle = `hsl(${hues[Math.floor((index / bars) * 3)]} / ${0.18 + level * 0.3})`;
            context.beginPath();
            context.roundRect(index * (barWidth + gap), height - barHeight, barWidth, barHeight, [2, 2, 0, 0]);
            context.fill();
          }
        } else {
          const layers = [
            { energy: smooth[0]!, base: 0.72, amp: 0.22, freq: 1.2, speed: 0.5, alpha: 0.14 },
            { energy: smooth[1]!, base: 0.78, amp: 0.18, freq: 2.1, speed: -0.8, alpha: 0.08 },
            { energy: smooth[2]!, base: 0.84, amp: 0.14, freq: 3.4, speed: 1.1, alpha: 0.1 },
          ];
          for (const [layerIndex, layer] of layers.entries()) {
            const amplitude = height * layer.amp * (0.12 + Math.min(1, layer.energy * 1.2));
            context.beginPath();
            const steps = 96;
            for (let step = 0; step <= steps; step += 1) {
              const x = (step / steps) * width;
              const spectrum = (data[Math.floor((step / steps) * 64) + layerIndex * 8] ?? 0) / 255;
              const wave = Math.sin((step / steps) * Math.PI * 2 * layer.freq + time * layer.speed + layerIndex) * 0.6 + Math.sin((step / steps) * Math.PI * 5 + time * layer.speed * 1.7) * 0.25;
              const y = height * layer.base - amplitude * wave - spectrum * height * 0.18 * (0.4 + layer.energy);
              if (step === 0) context.moveTo(x, y);
              else context.lineTo(x, y);
            }
            if (shape === "linea") {
              // Solo el trazo: no tapa la escena.
              context.strokeStyle = `hsl(${hues[layerIndex]} / ${0.5 + layer.energy * 0.4})`;
              context.lineWidth = layerIndex === 0 ? 2 : 1.25;
              context.shadowColor = `hsl(${hues[layerIndex]})`;
              context.shadowBlur = 8;
              context.stroke();
              context.shadowBlur = 0;
            } else {
              context.lineTo(width, height);
              context.lineTo(0, height);
              context.closePath();
              context.fillStyle = `hsl(${hues[layerIndex]} / ${layer.alpha})`;
              context.fill();
            }
          }
        }
      }
      frame = requestAnimationFrame(draw);
    };
    start = performance.now();
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [analyser, isPlaying, variant, reduced, theme, shape]);
  return <canvas ref={canvasRef} className={`lofi-waves is-${variant}`} aria-hidden="true" />;
};

export const LofiPlayer = () => {
  const catalog = useQuery(lofiQuery).data;
  const moods = catalog?.moods ?? [];
  const scenes = useQuery(scenesQuery).data ?? [];
  const audioRef = useRef<HTMLAudioElement>(null);
  const { analyser, connect } = useAnalyser(audioRef);
  const [moodId, setMoodId] = useState(() => localStorage.getItem(MOOD_KEY) ?? "chill");
  const [sceneId, setSceneId] = useState(() => localStorage.getItem(SCENE_KEY) ?? "cozy-studio");
  const [index, setIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(() => Number(localStorage.getItem(VOLUME_KEY) ?? 0.5));
  const [isOpen, setIsOpen] = useState(false);
  const [panel, setPanel] = useState<"sonidos" | "onda" | null>(null);
  const [wave, setWave] = useState(() => readJson(WAVE_KEY, { theme: "lima", shape: "ondas" as WaveShape }));
  const servedEffects = useQuery(effectsQuery).data ?? [];
  const effectIds = Object.keys(EFFECTS).filter((id) => servedEffects.includes(id));
  // La mezcla: los sonidos encendidos y su volumen. Suenan mientras suena el reproductor.
  const [mix, setMix] = useState<Record<string, number>>(() => readJson(EFFECTS_KEY, {}));
  const effectAudios = useRef(new Map<string, HTMLAudioElement>());
  const [time, setTime] = useState({ at: 0, total: 0 });
  const history = useRef<number[]>([]);
  const mood = moods.find((candidate) => candidate.id === moodId) ?? moods[0];
  const track = mood?.tracks[index % mood.tracks.length];
  const scene = scenes.includes(sceneId) ? sceneId : scenes[0];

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
    localStorage.setItem(EFFECTS_KEY, JSON.stringify(mix));
    const audios = effectAudios.current;
    for (const [id, level] of Object.entries(mix)) {
      let audio = audios.get(id);
      if (!audio) {
        audio = new Audio(`/api/lofi/efectos/${id}.mp3`);
        audio.loop = true;
        audios.set(id, audio);
      }
      audio.volume = Math.min(1, level * volume);
      if (isPlaying && audio.paused) void audio.play().catch(() => undefined);
      if (!isPlaying && !audio.paused) audio.pause();
    }
    for (const [id, audio] of audios) if (!(id in mix)) audio.pause();
  }, [mix, isPlaying, volume]);
  useEffect(() => () => effectAudios.current.forEach((audio) => audio.pause()), []);
  useEffect(() => {
    localStorage.setItem(WAVE_KEY, JSON.stringify(wave));
  }, [wave]);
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
  // Encender un sonido con el reproductor en pausa también lo pone a sonar.
  const toggleEffect = (id: string) => {
    setMix(({ [id]: current, ...rest }) => (current === undefined ? { ...rest, [id]: 0.6 } : rest));
    if (!(id in mix) && !isPlaying) toggle();
  };
  const waveTheme = WAVE_THEMES.find((candidate) => candidate.id === wave.theme) ?? WAVE_THEMES[0]!;
  const activeEffects = Object.keys(mix).length;
  const number = track.replace(/\.mp3$/, "").split("_").at(-1);
  const label = MOOD_LABELS[mood.id] ?? mood.id;
  const thumbnailUrl = scene ? sceneMiniUrl(scene) : null;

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
                {scene ? <img key={scene} className="lofi-modal-bg" src={sceneUrl(scene)} alt="" draggable={false} /> : null}
                <div className="lofi-modal-shade" aria-hidden="true" />
                <LofiWaves analyser={analyser} isPlaying={isPlaying} variant="big" theme={waveTheme} shape={wave.shape} />
                <div className="lofi-modal-top">
                  <div className="lofi-modal-seg" role="radiogroup" aria-label="Ánimo">
                    {moods.map((candidate) => (
                      <button key={candidate.id} type="button" role="radio" aria-checked={candidate === mood} onClick={() => pickMood(candidate.id)}>
                        {MOOD_LABELS[candidate.id] ?? candidate.id}
                      </button>
                    ))}
                  </div>
                  <div className="lofi-modal-seg">
                    <button type="button" aria-pressed={panel === "sonidos"} onClick={() => setPanel(panel === "sonidos" ? null : "sonidos")}>
                      Sonidos{activeEffects ? <b className="lofi-modal-count">{activeEffects}</b> : null}
                    </button>
                    <button type="button" aria-pressed={panel === "onda"} onClick={() => setPanel(panel === "onda" ? null : "onda")}>
                      Onda
                    </button>
                  </div>
                  <button type="button" className="lofi-modal-close" aria-label="Cerrar" onClick={() => setIsOpen(false)}>
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="m6 6 12 12M18 6 6 18" />
                    </svg>
                  </button>
                </div>
                {panel === "sonidos" ? (
                  <div className="lofi-modal-panel" role="group" aria-label="Sonidos">
                    <div className="lofi-modal-panel-head">
                      <span>Sonidos de ambiente</span>
                      {activeEffects ? (
                        <button type="button" onClick={() => setMix({})}>
                          Apagar todos
                        </button>
                      ) : null}
                    </div>
                    <div className="lofi-effects">
                      {effectIds.map((id) => {
                        const { label: effectLabel, Icon } = EFFECTS[id]!;
                        const level = mix[id];
                        return (
                          <div key={id} className="lofi-effect" data-on={level !== undefined || undefined}>
                            <button type="button" aria-pressed={level !== undefined} onClick={() => toggleEffect(id)}>
                              <Icon size={18} />
                              <span>{effectLabel}</span>
                            </button>
                            {level !== undefined ? <input type="range" min={0.05} max={1} step={0.05} value={level} aria-label={`Volumen de ${effectLabel}`} onChange={(event) => setMix((current) => ({ ...current, [id]: Number(event.target.value) }))} /> : null}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : null}
                {panel === "onda" ? (
                  <div className="lofi-modal-panel is-wave" role="group" aria-label="Onda">
                    <div className="lofi-modal-panel-head">
                      <span>Tema</span>
                      <span className="lofi-modal-panel-hint">{waveTheme.label}</span>
                    </div>
                    <div className="lofi-wave-themes" role="radiogroup" aria-label="Tema de la onda">
                      {WAVE_THEMES.map((candidate) => (
                        <button key={candidate.id} type="button" role="radio" aria-checked={candidate === waveTheme} title={candidate.label} aria-label={candidate.label} style={{ background: swatch(candidate) }} onClick={() => setWave({ ...wave, theme: candidate.id })} />
                      ))}
                    </div>
                    <div className="lofi-modal-panel-head">
                      <span>Forma</span>
                    </div>
                    <div className="lofi-modal-seg is-inline" role="radiogroup" aria-label="Forma de la onda">
                      {WAVE_SHAPES.map((candidate) => (
                        <button key={candidate.id} type="button" role="radio" aria-checked={candidate.id === wave.shape} onClick={() => setWave({ ...wave, shape: candidate.id })}>
                          {candidate.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
                <div className="lofi-modal-body">
                  <div className="lofi-modal-head">
                    <div>
                      <p className="lofi-modal-scene">{scene ? sceneLabel(scene) : ""}</p>
                      <h2>
                        {label} <span>#{number}</span>
                      </h2>
                    </div>
                    <div className="lofi-modal-scenes" role="radiogroup" aria-label="Escena">
                      {scenes.map((candidate) => (
                        <button key={candidate} type="button" role="radio" aria-checked={candidate === scene} title={sceneLabel(candidate)} onClick={() => pickScene(candidate)}>
                          <img src={sceneMiniUrl(candidate)} alt="" loading="lazy" draggable={false} />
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
