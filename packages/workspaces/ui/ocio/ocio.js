// Ocio: three side-panel surfaces ported from the old Lens. Música plays Lofito playlists, YouTube stations, radio
// streams and offline noise, with Lofito scenes (looping video) and an ambience mixer; it keeps playing when you
// leave the surface. Agua reminds you to drink every 30 or 60 minutes. Video plays a YouTube, Vimeo or MP4 link.
// Everything is remembered in this browser only.
import { LOFITO_EFFECTS, LOFITO_SETS } from "./lofito-catalog.js";

const ASSETS = "https://pub-0f8ed9369cd240529d7b35eac377f1f9.r2.dev";
const playlist = (folder, count, name) => ({ id: `lofito-${folder}`, name, note: `${count} temas · Lofito`, group: "Lofito", tracks: Array.from({ length: count }, (_, index) => `${ASSETS}/ogtracks/${folder}/${folder}_${index + 1}.mp3`) });
const youtube = (id, name, note, group, blocked = false) => ({ id: `yt-${id}`, name, note, group, youtubeId: id, blocked });
const stream = (id, name, note, group, url) => ({ id, name, note, group, stream: url });
const noise = (id, name, note, group, settings) => ({ id, name, note, group, noise: settings });
export const STATIONS = [
  playlist("chill", 24, "Chill"),
  playlist("jazzy", 25, "Jazzy"),
  playlist("sleepy", 19, "Sleepy"),
  youtube("5yx6BWlEVcY", "Chillhop Radio", "Jazzy y lofi hip hop · YouTube", "Radios"),
  youtube("7NOSDKb0HlU", "Chillhop · study", "Beats para estudiar · YouTube", "Radios"),
  youtube("qH3fETPsqXU", "Chill with Taiki", "Para dormir o relajarse · YouTube", "Radios"),
  youtube("4xDzrJKXOOY", "Lofi Girl · synthwave", "Synthwave · YouTube", "Radios"),
  youtube("jfKfPfyJRdk", "Lofi Girl", "Se abre en YouTube", "Radios", true),
  stream("laut-lofi", "Lofi Radio", "laut.fm", "Radios", "https://lofi.stream.laut.fm/lofi"),
  stream("soma-groovesalad", "Groove Salad", "Downtempo · SomaFM", "Radios", "https://ice1.somafm.com/groovesalad-128-mp3"),
  stream("soma-fluid", "Fluid", "Hip hop instrumental · SomaFM", "Radios", "https://ice1.somafm.com/fluid-128-mp3"),
  stream("soma-lush", "Lush", "Electrónica suave · SomaFM", "Radios", "https://ice1.somafm.com/lush-128-mp3"),
  noise("rain-soft", "Lluvia suave", "Sin internet", "Lluvia y sueño", { color: "pink", lowpass: 6000, highpass: 400, gain: 0.55 }),
  noise("rain-window", "Lluvia en la ventana", "Sin internet", "Lluvia y sueño", { color: "white", lowpass: 9000, highpass: 1200, gain: 0.3 }),
  noise("rain-storm", "Tormenta lejana", "Sin internet", "Lluvia y sueño", { color: "brown", lowpass: 1400, highpass: 60, gain: 0.9 }),
  stream("soma-dronezone", "Drone Zone", "Ambient · SomaFM", "Lluvia y sueño", "https://ice1.somafm.com/dronezone-128-mp3"),
  noise("brown-noise", "Ruido marrón", "Para dormir · sin internet", "Lluvia y sueño", { color: "brown", lowpass: 800, highpass: 30, gain: 1 }),
];

const read = (key, fallback) => {
  try {
    return { ...fallback, ...JSON.parse(localStorage.getItem(key) || "{}") };
  } catch {
    return { ...fallback };
  }
};
const write = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
};
const escapeHtml = (text) => String(text ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export const initOcio = ({ notify, onMusicChange = () => {}, onWater = () => {}, isClaudeWaiting = () => false }) => {
  // ── Música ───────────────────────────────────────────────────────────────
  const music = read("lens-ws-music", { stationId: STATIONS[0].id, volume: 60, rain: 0, sceneId: "seoul-outside", night: false, weather: false, tab: "stations", track: 0, effects: {} });
  // The ambience mixer starts silent each time (browsers won't autoplay it anyway).
  music.effects = {};
  let playing = false;
  let audioContext = null;
  const audio = new Audio();
  audio.preload = "none";
  let noiseNodes = null;
  let rainNodes = null;
  const effectAudio = new Map();
  // YouTube lives outside the panel (1 px, see-through) so it keeps playing on any surface.
  const ytHost = Object.assign(document.createElement("div"), { className: "ocio-yt-host" });
  document.body.append(ytHost);
  const station = () => STATIONS.find((candidate) => candidate.id === music.stationId) ?? STATIONS[0];
  const save = () => write("lens-ws-music", music);
  const context = () => (audioContext ??= new AudioContext());
  const noiseBuffer = (color) => {
    const ctx = context();
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    let b0 = 0, b1 = 0, b2 = 0;
    for (let index = 0; index < data.length; index += 1) {
      const white = Math.random() * 2 - 1;
      if (color === "brown") data[index] = last = (last + 0.02 * white) / 1.02;
      else if (color === "pink") {
        b0 = 0.99765 * b0 + white * 0.099046;
        b1 = 0.963 * b1 + white * 0.2965164;
        b2 = 0.57 * b2 + white * 1.0526913;
        data[index] = (b0 + b1 + b2 + white * 0.1848) * 0.11;
      } else data[index] = white;
    }
    if (color === "brown") for (let index = 0; index < data.length; index += 1) data[index] *= 3.5;
    return buffer;
  };
  const startNoise = ({ color, lowpass, highpass, gain }, level) => {
    const ctx = context();
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer(color);
    source.loop = true;
    const low = Object.assign(ctx.createBiquadFilter(), { type: "lowpass" });
    low.frequency.value = lowpass;
    const high = Object.assign(ctx.createBiquadFilter(), { type: "highpass" });
    high.frequency.value = highpass;
    const amp = ctx.createGain();
    amp.gain.value = gain * level;
    source.connect(high).connect(low).connect(amp).connect(ctx.destination);
    source.start();
    return { source, amp, gain };
  };
  const stopNodes = (nodes) => {
    try {
      nodes?.source.stop();
    } catch {}
  };
  const youtubeCommand = (func, args = []) => ytHost.querySelector("iframe")?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args }), "*");
  const applyVolume = () => {
    const level = music.volume / 100;
    audio.volume = level;
    if (noiseNodes) noiseNodes.amp.gain.value = noiseNodes.gain * level;
    youtubeCommand("setVolume", [music.volume]);
  };
  const applyRain = () => {
    if (music.rain > 0 && playing) {
      if (!rainNodes) rainNodes = startNoise({ color: "pink", lowpass: 6000, highpass: 400, gain: 0.55 }, music.rain / 100);
      else rainNodes.amp.gain.value = 0.55 * (music.rain / 100);
    } else if (rainNodes) {
      stopNodes(rainNodes);
      rainNodes = null;
    }
  };
  const stopAll = () => {
    audio.pause();
    stopNodes(noiseNodes);
    noiseNodes = null;
    ytHost.innerHTML = "";
  };
  const play = () => {
    const current = station();
    stopAll();
    if (current.blocked) {
      window.open(`https://www.youtube.com/watch?v=${current.youtubeId}`, "_blank", "noopener");
      playing = false;
      return render();
    }
    playing = true;
    if (current.tracks) {
      audio.src = current.tracks[music.track % current.tracks.length];
      audio.play().catch(() => notify?.({ kind: "error", title: "No se pudo reproducir", body: "El navegador bloqueó el audio: toca play otra vez." }));
    } else if (current.stream) {
      audio.src = current.stream;
      audio.play().catch(() => notify?.({ kind: "error", title: "La radio no responde", body: "Prueba otra estación." }));
    } else if (current.youtubeId) {
      ytHost.innerHTML = `<iframe src="https://www.youtube.com/embed/${current.youtubeId}?autoplay=1&enablejsapi=1&controls=0&origin=${encodeURIComponent(location.origin)}" allow="autoplay; encrypted-media" title="${escapeHtml(current.name)}"></iframe>`;
      ytHost.querySelector("iframe").addEventListener("load", () => setTimeout(applyVolume, 600));
    } else if (current.noise) noiseNodes = startNoise(current.noise, music.volume / 100);
    applyVolume();
    applyRain();
    render();
  };
  const pause = () => {
    playing = false;
    stopAll();
    applyRain();
    render();
  };
  const next = (step = 1) => {
    const current = station();
    if (current.tracks) {
      music.track = (music.track + step + current.tracks.length) % current.tracks.length;
      save();
      if (playing) play();
      else render();
      return;
    }
    const list = STATIONS.filter((candidate) => !candidate.blocked);
    const index = list.findIndex((candidate) => candidate.id === current.id);
    music.stationId = list[(index + step + list.length) % list.length].id;
    music.track = 0;
    save();
    if (playing) play();
    else render();
  };
  audio.addEventListener("ended", () => station().tracks && next(1));

  // Scenes and ambience.
  const allScenes = LOFITO_SETS.flatMap((set) => set.scenes.map((scene) => ({ ...scene, set })));
  const currentScene = () => allScenes.find((scene) => scene.id === music.sceneId) ?? allScenes[0];
  const sceneVideo = (scene) => (music.weather && music.night && scene.weatherNightVideo) || (music.weather && scene.weatherVideo) || (music.night && scene.nightVideo) || scene.dayVideo;
  const setEffect = (id, level) => {
    music.effects[id] = level;
    save();
    let player = effectAudio.get(id);
    if (level > 0) {
      if (!player) {
        const effect = LOFITO_EFFECTS.find((candidate) => candidate.id === id);
        player = Object.assign(new Audio(effect.url), { loop: true });
        effectAudio.set(id, player);
      }
      player.volume = level / 100;
      if (player.paused) player.play().catch(() => {});
    } else if (player) player.pause();
  };

  const sceneHtml = () => {
    const scene = currentScene();
    return `<div class="ocio-scene">
      <video src="${escapeHtml(sceneVideo(scene))}" muted loop autoplay playsinline preload="metadata"></video>
      <div class="ocio-scene-chips"><span class="ocio-chip">${escapeHtml(scene.set.name)} · ${escapeHtml(scene.name)}</span>${scene.nightVideo ? `<button type="button" class="ocio-chip" data-ocio-night aria-pressed="${music.night}">Noche</button>` : ""}${scene.weatherVideo ? `<button type="button" class="ocio-chip" data-ocio-weather aria-pressed="${music.weather}">${scene.weatherKind === "snow" ? "Nieve" : scene.weatherKind === "fire" ? "Fuego" : "Lluvia"}</button>` : ""}</div>
      <div class="ocio-scene-nav"><button type="button" class="ocio-chip" data-ocio-scene-step="-1" aria-label="Escena anterior">‹</button><button type="button" class="ocio-chip" data-ocio-scene-step="1" aria-label="Escena siguiente">›</button></div>
    </div>`;
  };
  const musicHtml = () => {
    const current = station();
    const nowLabel = current.tracks ? `${current.name} · tema ${music.track + 1}` : current.name;
    const tabs = [["stations", "Estaciones"], ["scenes", "Escenas"], ["ambience", "Ambiente"]];
    const groups = [...new Set(STATIONS.map((candidate) => candidate.group))];
    const list =
      music.tab === "stations"
        ? groups.map((group) => `<p class="ocio-group">${group}</p>${STATIONS.filter((candidate) => candidate.group === group).map((candidate) => `<button type="button" class="ocio-row" data-ocio-station="${candidate.id}" aria-current="${candidate.id === current.id}"><span class="ocio-row-dot${candidate.id === current.id && playing ? " is-on" : ""}"></span><span><b>${escapeHtml(candidate.name)}</b><small>${escapeHtml(candidate.note)}</small></span>${candidate.blocked ? '<span class="ocio-row-tag">↗</span>' : ""}</button>`).join("")}`).join("")
        : music.tab === "scenes"
          ? LOFITO_SETS.map((set) => `<p class="ocio-group">${escapeHtml(set.name)}<button type="button" class="ocio-mini" data-ocio-set-mix="${set.id}">Su ambiente</button></p>${set.scenes.map((scene) => `<button type="button" class="ocio-row" data-ocio-scene="${scene.id}" aria-current="${scene.id === music.sceneId}"><span class="ocio-row-dot${scene.id === music.sceneId ? " is-on" : ""}"></span><span><b>${escapeHtml(scene.name)}</b><small>${scene.nightVideo ? "Día y noche" : "Día"}${scene.weatherVideo ? " · clima" : ""}</small></span></button>`).join("")}`).join("")
          : `<div class="ocio-mixer-actions"><button type="button" class="ocio-mini" data-ocio-set-mix="${currentScene().set.id}">Ambiente de ${escapeHtml(currentScene().set.name)}</button><button type="button" class="ocio-mini" data-ocio-mix-stop>Parar todo</button></div>${LOFITO_EFFECTS.map((effect) => `<div class="ocio-mix"><span>${escapeHtml(effect.name)}</span><input type="range" min="0" max="100" step="5" value="${music.effects[effect.id] ?? 0}" data-ocio-effect="${effect.id}" aria-label="${escapeHtml(effect.name)}"></div>`).join("")}`;
    return `${sceneHtml()}
      <div class="ocio-now"><span class="ocio-eq${playing ? " is-on" : ""}" aria-hidden="true"><i></i><i></i><i></i><i></i></span><div><b>${escapeHtml(nowLabel)}</b><small>${playing ? "Sonando" : "En pausa"} · ${escapeHtml(current.note)}</small></div>
        <div class="ocio-ctrls"><button type="button" class="ocio-btn" data-ocio-prev aria-label="Anterior"><svg viewBox="0 0 24 24"><path d="M18 5v14l-9-7zM7 5v14"></path></svg></button><button type="button" class="ocio-btn is-play" data-ocio-toggle aria-label="${playing ? "Pausa" : "Reproducir"}">${playing ? '<svg viewBox="0 0 24 24"><path d="M8 5h3v14H8zM13 5h3v14h-3z" class="fill"></path></svg>' : '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" class="fill"></path></svg>'}</button><button type="button" class="ocio-btn" data-ocio-next aria-label="Siguiente"><svg viewBox="0 0 24 24"><path d="M6 5v14l9-7zM17 5v14"></path></svg></button></div></div>
      <label class="ocio-slider"><span>Volumen</span><input type="range" min="0" max="100" step="1" value="${music.volume}" data-ocio-volume><output>${music.volume}%</output></label>
      <label class="ocio-slider"><span>Lluvia</span><input type="range" min="0" max="100" step="1" value="${music.rain}" data-ocio-rain><output>${music.rain}%</output></label>
      <div class="ocio-tabs" role="tablist">${tabs.map(([id, label]) => `<button type="button" role="tab" data-ocio-tab="${id}" aria-selected="${music.tab === id}">${label}</button>`).join("")}</div>
      <div class="ocio-list">${list}</div>`;
  };

  // ── Agua ─────────────────────────────────────────────────────────────────
  const today = () => new Date().toDateString();
  const water = read("lens-ws-water", { interval: 60, last: Date.now(), day: today(), cups: 0, goal: 8, snoozeUntil: 0, skipWhenWaiting: true });
  const saveWater = () => write("lens-ws-water", water);
  if (water.day !== today()) Object.assign(water, { day: today(), cups: 0 });
  const drank = () => {
    if (water.day !== today()) Object.assign(water, { day: today(), cups: 0 });
    water.cups += 1;
    water.last = Date.now();
    water.snoozeUntil = 0;
    water.notifiedAt = 0;
    saveWater();
    onWater({ due: false, celebrate: true });
    render();
  };
  const snooze = () => {
    water.snoozeUntil = Date.now() + 10 * 60 * 1000;
    water.notifiedAt = 0;
    saveWater();
    onWater({ due: false });
    render();
  };
  const waterHtml = () => {
    const due = water.interval ? water.last + water.interval * 60000 : 0;
    const left = water.interval ? Math.max(0, Math.ceil((Math.max(due, water.snoozeUntil) - Date.now()) / 60000)) : 0;
    const progress = water.interval ? Math.min(1, (Date.now() - water.last) / (water.interval * 60000)) : 0;
    const circumference = 276.5;
    return `<div class="ocio-ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" class="ocio-ring-track"></circle><circle cx="50" cy="50" r="44" class="ocio-ring-fill" style="stroke-dashoffset: ${circumference * (1 - progress)}"></circle></svg><div><b>${water.interval ? (left ? `${left} min` : "Ahora") : "—"}</b><small>${water.interval ? (left ? "para el próximo vaso" : "toca tomar agua") : "recordatorio apagado"}</small></div></div>
      <div class="ocio-cups" aria-label="${water.cups} de ${water.goal} vasos">${Array.from({ length: water.goal }, (_, index) => `<span class="${index < water.cups ? "is-full" : ""}"></span>`).join("")}</div>
      <p class="ocio-cups-label">${water.cups} de ${water.goal} vasos hoy</p>
      <div class="ocio-two"><button type="button" class="ocio-action is-water" data-ocio-drank><svg viewBox="0 0 24 24"><path d="M12 3s6 6.4 6 11a6 6 0 0 1-12 0c0-4.6 6-11 6-11Z"></path></svg>Tomé agua</button><button type="button" class="ocio-action" data-ocio-snooze>En 10 min</button></div>
      <div class="ocio-setting"><div>Cada cuánto<small>Te avisa arriba, en la isla</small></div><div class="ocio-seg">${[[30, "30 min"], [60, "1 h"], [0, "No"]].map(([value, label]) => `<button type="button" data-ocio-interval="${value}" aria-pressed="${water.interval === value}">${label}</button>`).join("")}</div></div>
      <div class="ocio-setting"><div>Vasos al día<small>Tu meta</small></div><div class="ocio-seg">${[6, 8, 10].map((value) => `<button type="button" data-ocio-goal="${value}" aria-pressed="${water.goal === value}">${value}</button>`).join("")}</div></div>
      <div class="ocio-setting"><div>Probar el aviso<small>Lo muestra ahora en la isla, como cuando toca</small></div><button type="button" class="ocio-mini" data-ocio-water-test>Probar</button></div>
      <div class="ocio-setting"><div>No avisar si Claude te espera<small>Primero el permiso, después el agua</small></div><button type="button" class="switch" data-ocio-skip role="switch" aria-checked="${water.skipWhenWaiting}"><i></i></button></div>`;
  };
  // Checked every 30 s, only while you are looking at the app.
  setInterval(() => {
    if (!water.interval || document.visibilityState !== "visible") return;
    const now = Date.now();
    if (now < water.snoozeUntil || now - water.last < water.interval * 60000) return;
    if (water.skipWhenWaiting && isClaudeWaiting()) return;
    if (water.notifiedAt && now - water.notifiedAt < 5 * 60000) return;
    water.notifiedAt = now;
    const minutes = Math.round((now - water.last) / 60000);
    // It shows at the top, in the island (like the old Lens), with "Listo" and "10 min" right there.
    onWater({ due: true, message: minutes >= 60 && minutes < 90 ? "Llevas una hora" : `Llevas ${minutes} minutos` });
    render();
  }, 30000);

  // ── Video ────────────────────────────────────────────────────────────────
  const videoState = read("lens-ws-video", { url: "", muted: false, loop: false, history: [] });
  // Each watched video gets a label from Claude (Música, Tutorial, Podcast…) by its title and channel; "Vistos"
  // filters by it.
  const VIDEO_LABEL_COLORS = { Música: "#f472b6", Tutorial: "#3b9eff", Podcast: "#DEDAF4", Charla: "#a78bfa", Noticias: "#22d3ee", Entretenimiento: "#3dd68c", Otro: "#a3a3a3" };
  let videoLabelFilter = null;
  const labelVideo = async (entry) => {
    if (entry.labelState) return;
    entry.labelState = "pending";
    const result = await fetch("/api/videos/classify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: entry.url }) })
      .then((response) => (response.ok ? response.json() : null))
      .catch(() => null);
    const stored = videoState.history.find((candidate) => candidate.url === entry.url);
    if (!stored) return;
    stored.labelState = result ? "done" : "";
    if (result) Object.assign(stored, { label: result.label, title: result.title || stored.title, author: result.author || stored.author });
    saveVideo();
    renderVideo({ keepPlayer: true });
  };
  const saveVideo = () => write("lens-ws-video", videoState);
  const parseVideo = (raw) => {
    const url = String(raw ?? "").trim();
    if (!url) return null;
    const youtubeMatch = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/))([\w-]{11})/);
    // The link's own ?t= (5541s, 1h32m21s or plain seconds) is where to start when nothing was saved yet.
    const linkStart = (() => {
      const value = url.match(/[?&#]t=([\dhms]+)/)?.[1];
      if (!value) return 0;
      if (/^\d+$/.test(value)) return Number(value);
      const [, hours = 0, minutes = 0, seconds = 0] = value.match(/(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?/) ?? [];
      return Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds);
    })();
    if (youtubeMatch) return { kind: "youtube", id: youtubeMatch[1], label: "YouTube", url, key: `youtube:${youtubeMatch[1]}`, linkStart };
    const vimeoMatch = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
    if (vimeoMatch) return { kind: "vimeo", id: vimeoMatch[1], label: "Vimeo", url, key: `vimeo:${vimeoMatch[1]}`, linkStart };
    if (/^https?:\/\/.+\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(url)) return { kind: "file", url, label: "Video", key: `file:${url.split("#")[0]}`, linkStart: 0 };
    return null;
  };
  // Only a video you just asked for plays by itself; opening Ocio again or re-rendering shows it paused.
  let playRequested = false;
  // Where you were in each video: saved every few seconds while it plays, and the player starts there next time.
  const RESUME_MIN_S = 10;
  const RESUME_TAIL_S = 15;
  const POSITION_SAVE_MS = 4000;
  videoState.positions ??= {};
  const positionKey = (raw) => parseVideo(raw)?.key ?? String(raw ?? "");
  const resumeAt = (video) => {
    const position = videoState.positions[video.key];
    if (!position || position.time < RESUME_MIN_S) return Math.floor(video.linkStart || 0);
    if (position.duration && position.time > position.duration - RESUME_TAIL_S) return 0;
    return Math.floor(position.time);
  };
  const formatClock = (seconds) => {
    const whole = Math.floor(seconds);
    const hours = Math.floor(whole / 3600);
    const minutes = Math.floor((whole % 3600) / 60);
    const rest = String(whole % 60).padStart(2, "0");
    return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${rest}` : `${minutes}:${rest}`;
  };
  let lastPositionSave = 0;
  const rememberPosition = (url, time, duration) => {
    const key = positionKey(url);
    if (!key || !Number.isFinite(time)) return;
    videoState.positions[key] = { time, duration: Number.isFinite(duration) ? duration : videoState.positions[key]?.duration ?? 0, at: Date.now() };
    if (Date.now() - lastPositionSave < POSITION_SAVE_MS) return;
    lastPositionSave = Date.now();
    saveVideo();
  };
  // YouTube and Vimeo report the time over postMessage once asked to; a .mp4 says it itself.
  window.addEventListener("message", (event) => {
    const iframe = surfaces.video?.querySelector(".ocio-player iframe");
    if (!iframe || event.source !== iframe.contentWindow) return;
    let data = event.data;
    try {
      if (typeof data === "string") data = JSON.parse(data);
    } catch {
      return;
    }
    const url = videoState.url;
    if (/youtube\.com$/.test(new URL(event.origin).hostname) && data?.event === "infoDelivery" && data.info?.currentTime !== undefined) {
      rememberPosition(url, data.info.currentTime, data.info.duration);
    } else if (/vimeo\.com$/.test(new URL(event.origin).hostname)) {
      if (data?.event === "ready") iframe.contentWindow.postMessage(JSON.stringify({ method: "addEventListener", value: "timeupdate" }), "*");
      if (data?.event === "timeupdate") rememberPosition(url, data.data?.seconds, data.data?.duration);
    }
  });
  const trackPlayer = () => {
    const player = surfaces.video?.querySelector(".ocio-player");
    const iframe = player?.querySelector("iframe");
    const media = player?.querySelector("video");
    if (iframe && /youtube/.test(iframe.src)) {
      iframe.addEventListener("load", () => {
        const listen = () => iframe.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), "https://www.youtube.com");
        listen();
        setTimeout(listen, 1500);
      }, { once: true });
    }
    if (media) {
      media.addEventListener("timeupdate", () => rememberPosition(videoState.url, media.currentTime, media.duration));
      media.addEventListener("pause", () => {
        lastPositionSave = 0;
        rememberPosition(videoState.url, media.currentTime, media.duration);
      });
    }
  };

  const playerHtml = (video) => {
    if (!video) return '<div class="ocio-player is-empty"><span>Pega arriba un link de YouTube, Vimeo o un .mp4</span></div>';
    const autoplay = playRequested ? 1 : 0;
    const resume = resumeAt(video);
    const flags = `${videoState.muted ? "&mute=1" : ""}${videoState.loop && video.kind === "youtube" ? `&loop=1&playlist=${video.id}` : ""}`;
    if (video.kind === "youtube") return `<div class="ocio-player"><iframe src="https://www.youtube.com/embed/${video.id}?autoplay=${autoplay}&rel=0&enablejsapi=1${resume ? `&start=${resume}` : ""}${flags}&origin=${encodeURIComponent(location.origin)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen title="Video de YouTube"></iframe></div>`;
    if (video.kind === "vimeo") return `<div class="ocio-player"><iframe src="https://player.vimeo.com/video/${video.id}?autoplay=${autoplay}${videoState.muted ? "&muted=1" : ""}${videoState.loop ? "&loop=1" : ""}${resume ? `#t=${resume}s` : ""}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen title="Video de Vimeo"></iframe></div>`;
    return `<div class="ocio-player"><video src="${escapeHtml(video.url)}${resume ? `#t=${resume}` : ""}" controls${autoplay ? " autoplay" : ""} playsinline${videoState.muted ? " muted" : ""}${videoState.loop ? " loop" : ""}></video></div>`;
  };
  const videoFilterHtml = () => {
    const labels = [...new Set(videoState.history.filter((entry) => entry.labelState === "done").map((entry) => entry.label))];
    if (labels.length < 2) return "";
    return `<div class="ocio-pills ocio-video-filters"><button type="button" class="ocio-pill" data-ocio-video-label="" aria-pressed="${!videoLabelFilter}">Todos</button>${labels.map((label) => `<button type="button" class="ocio-pill" data-ocio-video-label="${escapeHtml(label)}" aria-pressed="${videoLabelFilter === label}">${escapeHtml(label)}</button>`).join("")}</div>`;
  };
  const videoHtml = () => {
    const video = parseVideo(videoState.url);
    return `<form class="ocio-url" data-ocio-video-form><input type="url" placeholder="Link de YouTube, Vimeo o .mp4" value="${escapeHtml(videoState.url)}" data-ocio-video-url aria-label="Link del video"><button type="submit">Ver</button></form>
      ${playerHtml(video)}
      <button type="button" class="ocio-clean-exit" data-ocio-video-clean aria-label="Salir de la vista limpia" title="Salir de la vista limpia"><svg viewBox="0 0 24 24" width="14" height="14"><path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M8 21H5a2 2 0 0 1-2-2v-3M16 21h3a2 2 0 0 0 2-2v-3"></path></svg></button>
      <div class="ocio-pills"><button type="button" class="ocio-pill" data-ocio-video-clean title="Solo el video, sin nada alrededor">Vista limpia</button><button type="button" class="ocio-pill" data-ocio-video-flag="muted" aria-pressed="${videoState.muted}">Sin sonido</button><button type="button" class="ocio-pill" data-ocio-video-flag="loop" aria-pressed="${videoState.loop}">Repetir</button>${video && video.kind !== "file" ? `<a class="ocio-pill" href="${escapeHtml(video.url)}" target="_blank" rel="noopener">Abrir en ${video.label} ↗</a>` : ""}</div>
      ${videoState.history.length ? `<p class="ocio-group">Vistos</p>${videoFilterHtml()}<div class="ocio-list">${videoState.history.filter((entry) => !videoLabelFilter || entry.label === videoLabelFilter).map((entry) => `<button type="button" class="ocio-row" data-ocio-video-again="${escapeHtml(entry.url)}"><span class="ocio-thumb"${entry.kind === "youtube" ? ` style="background-image: url(https://i.ytimg.com/vi/${entry.id}/mqdefault.jpg)"` : ""}></span><span><b>${escapeHtml(entry.title || `${entry.source ?? entry.label} · ${entry.short}`)}</b><small>${entry.author ? `${escapeHtml(entry.author)} · ` : ""}${videoState.positions?.[positionKey(entry.url)]?.time > RESUME_MIN_S ? `quedaste en ${formatClock(videoState.positions[positionKey(entry.url)].time)} · ` : ""}${new Date(entry.at).toLocaleString("es", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</small>${entry.labelState === "done" && VIDEO_LABEL_COLORS[entry.label] ? `<i class="ocio-video-label" style="--label: ${VIDEO_LABEL_COLORS[entry.label]}">${escapeHtml(entry.label)}</i>` : entry.labelState === "pending" ? '<i class="ocio-video-label is-pending">Etiquetando…</i>' : ""}</span></button>`).join("")}</div>` : ""}`;
  };
  const openVideo = (raw) => {
    const video = parseVideo(raw);
    if (!video) return notify?.({ kind: "error", title: "No reconozco ese link", body: "Sirven YouTube, Vimeo o un archivo .mp4/.webm." });
    videoState.url = video.url;
    playRequested = true;
    const short = video.kind === "file" ? video.url.split("/").pop().slice(0, 40) : video.id;
    const previous = videoState.history.find((entry) => entry.url === video.url);
    const entry = previous?.labelState === "done" ? { ...previous, at: Date.now() } : { url: video.url, kind: video.kind, id: video.id, source: video.label, label: "", short, at: Date.now() };
    videoState.history = [entry, ...videoState.history.filter((candidate) => candidate.url !== video.url)].slice(0, 12);
    saveVideo();
    renderVideo();
    if (entry.labelState !== "done" && video.kind !== "file") void labelVideo(entry);
  };

  // ── Rendering and events ─────────────────────────────────────────────────
  const surfaces = { music: document.getElementById("surface-music"), water: document.getElementById("surface-water"), video: document.getElementById("surface-video") };
  let lastSceneSrc = "";
  const render = () => {
    if (surfaces.music) {
      // The scene video is kept when only the controls change, so it doesn't restart.
      const src = sceneVideo(currentScene());
      const keep = src === lastSceneSrc ? surfaces.music.querySelector(".ocio-scene") : null;
      surfaces.music.innerHTML = musicHtml();
      if (keep) surfaces.music.querySelector(".ocio-scene").replaceWith(keep);
      lastSceneSrc = src;
      if (reducedMotion()) surfaces.music.querySelector(".ocio-scene video")?.pause();
    }
    if (surfaces.water) surfaces.water.innerHTML = waterHtml();
    onMusicChange({ playing, label: station().tracks ? `${station().name} · tema ${music.track + 1}` : station().name });
  };
  window.addEventListener("pagehide", () => {
    lastPositionSave = 0;
    saveVideo();
  });
  const renderVideo = ({ keepPlayer = false } = {}) => {
    if (!surfaces.video) return;
    surfaces.video.classList.toggle("is-clean", Boolean(videoState.clean));
    const player = keepPlayer ? surfaces.video.querySelector(".ocio-player") : null;
    surfaces.video.innerHTML = videoHtml();
    // A label arriving mid-video must not rebuild the iframe (that would stop it): the old player stays.
    if (player) surfaces.video.querySelector(".ocio-player")?.replaceWith(player);
    else trackPlayer();
    playRequested = false;
  };
  surfaces.music?.addEventListener("click", (event) => {
    const target = event.target;
    if (target.closest("[data-ocio-toggle]")) return playing ? pause() : play();
    if (target.closest("[data-ocio-next]")) return next(1);
    if (target.closest("[data-ocio-prev]")) return next(-1);
    const tab = target.closest("[data-ocio-tab]");
    if (tab) {
      music.tab = tab.dataset.ocioTab;
      save();
      return render();
    }
    const pick = target.closest("[data-ocio-station]");
    if (pick) {
      music.stationId = pick.dataset.ocioStation;
      music.track = 0;
      save();
      return play();
    }
    const scene = target.closest("[data-ocio-scene]");
    if (scene) {
      music.sceneId = scene.dataset.ocioScene;
      save();
      return render();
    }
    const step = target.closest("[data-ocio-scene-step]");
    if (step) {
      const index = allScenes.findIndex((candidate) => candidate.id === currentScene().id);
      music.sceneId = allScenes[(index + Number(step.dataset.ocioSceneStep) + allScenes.length) % allScenes.length].id;
      save();
      return render();
    }
    if (target.closest("[data-ocio-night]")) {
      music.night = !music.night;
      save();
      return render();
    }
    if (target.closest("[data-ocio-weather]")) {
      music.weather = !music.weather;
      save();
      return render();
    }
    const mix = target.closest("[data-ocio-set-mix]");
    if (mix) {
      const set = LOFITO_SETS.find((candidate) => candidate.id === mix.dataset.ocioSetMix);
      for (const effect of LOFITO_EFFECTS) setEffect(effect.id, set?.effectIds.includes(effect.id) ? 50 : 0);
      return render();
    }
    if (target.closest("[data-ocio-mix-stop]")) {
      for (const effect of LOFITO_EFFECTS) setEffect(effect.id, 0);
      return render();
    }
  });
  surfaces.music?.addEventListener("input", (event) => {
    const target = event.target;
    if (target.matches("[data-ocio-volume]")) {
      music.volume = Number(target.value);
      target.nextElementSibling.textContent = `${music.volume}%`;
      applyVolume();
      save();
    } else if (target.matches("[data-ocio-rain]")) {
      music.rain = Number(target.value);
      target.nextElementSibling.textContent = `${music.rain}%`;
      applyRain();
      save();
    } else if (target.matches("[data-ocio-effect]")) setEffect(target.dataset.ocioEffect, Number(target.value));
  });
  surfaces.water?.addEventListener("click", (event) => {
    const target = event.target;
    if (target.closest("[data-ocio-drank]")) return drank();
    if (target.closest("[data-ocio-snooze]")) return snooze();
    if (target.closest("[data-ocio-water-test]")) {
      const minutes = Math.max(1, Math.round((Date.now() - water.last) / 60000));
      return onWater({ due: true, message: `Llevas ${minutes} ${minutes === 1 ? "minuto" : "minutos"} · es una prueba` });
    }
    const interval = target.closest("[data-ocio-interval]");
    if (interval) {
      water.interval = Number(interval.dataset.ocioInterval);
      water.last = Date.now();
      saveWater();
      return render();
    }
    const goal = target.closest("[data-ocio-goal]");
    if (goal) {
      water.goal = Number(goal.dataset.ocioGoal);
      saveWater();
      return render();
    }
    if (target.closest("[data-ocio-skip]")) {
      water.skipWhenWaiting = !water.skipWhenWaiting;
      saveWater();
      return render();
    }
  });
  surfaces.video?.addEventListener("submit", (event) => {
    if (!event.target.matches("[data-ocio-video-form]")) return;
    event.preventDefault();
    openVideo(event.target.querySelector("[data-ocio-video-url]").value);
  });
  surfaces.video?.addEventListener("click", (event) => {
    // Clean view is only a class on the surface: the playing iframe is never rebuilt.
    if (event.target.closest("[data-ocio-video-clean]")) {
      videoState.clean = !videoState.clean;
      saveVideo();
      surfaces.video.classList.toggle("is-clean", videoState.clean);
      return;
    }
    const labelFilter = event.target.closest("[data-ocio-video-label]");
    if (labelFilter) {
      videoLabelFilter = labelFilter.dataset.ocioVideoLabel || null;
      return renderVideo({ keepPlayer: true });
    }
    const again = event.target.closest("[data-ocio-video-again]");
    if (again) return openVideo(again.dataset.ocioVideoAgain);
    const flag = event.target.closest("[data-ocio-video-flag]");
    if (flag) {
      videoState[flag.dataset.ocioVideoFlag] = !videoState[flag.dataset.ocioVideoFlag];
      saveVideo();
      renderVideo();
    }
  });
  // The water ring counts down while its surface is open.
  setInterval(() => {
    if (surfaces.water && surfaces.water.offsetParent) surfaces.water.innerHTML = waterHtml();
  }, 30000);
  render();
  renderVideo();
  return { toggle: () => (playing ? pause() : play()), next: () => next(1), prev: () => next(-1), isPlaying: () => playing, drank, snooze };
};
