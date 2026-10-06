import { notify } from "@/components/notify/notify";
import { isRecord } from "../utils/is-record";
import {
  SECONDS_PER_HOUR,
  SECONDS_PER_MINUTE,
  VIDEO_HISTORY_LIMIT,
  VIDEO_POSITION_SAVE_MS,
  VIDEO_RESUME_MIN_S,
  VIDEO_RESUME_TAIL_S,
  VIDEO_SHORT_NAME_CHARS,
} from "./ocio-constants";
import { saveVideoNow, useOcioStore } from "./ocio-store";
import type { ParsedVideo, VideoHistoryEntry } from "./ocio-types";

const YOUTUBE_PATTERN =
  /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/))([\w-]{11})/;
const VIMEO_PATTERN = /vimeo\.com\/(?:video\/)?(\d+)/;
const FILE_PATTERN = /^https?:\/\/.+\.(mp4|webm|ogg|mov)(\?.*)?$/i;

// The link's own ?t= (5541s, 1h32m21s or plain seconds) is where to start when nothing was saved yet.
const linkStartOf = (url: string) => {
  const value = url.match(/[?&#]t=([\dhms]+)/)?.[1];
  if (!value) return 0;
  if (/^\d+$/.test(value)) return Number(value);
  const [, hours = 0, minutes = 0, seconds = 0] =
    value.match(/(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?/) ?? [];
  return Number(hours) * SECONDS_PER_HOUR + Number(minutes) * SECONDS_PER_MINUTE + Number(seconds);
};

export const parseVideo = (raw: string): ParsedVideo | null => {
  const url = String(raw ?? "").trim();
  if (!url) return null;
  const linkStart = linkStartOf(url);
  const youtubeId = url.match(YOUTUBE_PATTERN)?.[1];
  if (youtubeId)
    return {
      kind: "youtube",
      id: youtubeId,
      label: "YouTube",
      url,
      key: `youtube:${youtubeId}`,
      linkStart,
    };
  const vimeoId = url.match(VIMEO_PATTERN)?.[1];
  if (vimeoId)
    return { kind: "vimeo", id: vimeoId, label: "Vimeo", url, key: `vimeo:${vimeoId}`, linkStart };
  if (FILE_PATTERN.test(url))
    return { kind: "file", url, label: "Video", key: `file:${url.split("#")[0]}`, linkStart: 0 };
  return null;
};

export const positionKey = (raw: string) => parseVideo(raw)?.key ?? String(raw ?? "");

const resumeAtOf = (video: ParsedVideo) => {
  const position = useOcioStore.getState().video.positions[video.key];
  if (!position || position.time < VIDEO_RESUME_MIN_S) return Math.floor(video.linkStart || 0);
  if (position.duration && position.time > position.duration - VIDEO_RESUME_TAIL_S) return 0;
  return Math.floor(position.time);
};

export const formatClock = (totalSeconds: number) => {
  const whole = Math.floor(totalSeconds);
  const hours = Math.floor(whole / SECONDS_PER_HOUR);
  const minutes = Math.floor((whole % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE);
  const rest = String(whole % SECONDS_PER_MINUTE).padStart(2, "0");
  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${rest}` : `${minutes}:${rest}`;
};

// The player is built only when you ask for a video or flip a flag: a label arriving mid-video (or the saved
// position moving) never rebuilds the iframe, which would stop it. Only a video you just asked for plays by itself.
export const rebuildPlayer = (isAutoplay: boolean) => {
  const { video, player } = useOcioStore.getState();
  const parsed = parseVideo(video.url);
  useOcioStore.setState({
    player: {
      version: player.version + 1,
      video: parsed,
      isAutoplay,
      resumeAt: parsed ? resumeAtOf(parsed) : 0,
      isMuted: video.muted,
      isLooping: video.loop,
    },
  });
};

let lastPositionSave = 0;
export const rememberPosition = (url: string, time: unknown, duration: unknown) => {
  const key = positionKey(url);
  if (!key || typeof time !== "number" || !Number.isFinite(time)) return;
  const { video, setVideo } = useOcioStore.getState();
  const knownDuration =
    typeof duration === "number" && Number.isFinite(duration)
      ? duration
      : (video.positions[key]?.duration ?? 0);
  setVideo(
    { positions: { ...video.positions, [key]: { time, duration: knownDuration, at: Date.now() } } },
    { isQuiet: true },
  );
  if (Date.now() - lastPositionSave < VIDEO_POSITION_SAVE_MS) return;
  lastPositionSave = Date.now();
  saveVideoNow();
};
export const flushPosition = () => {
  lastPositionSave = 0;
  saveVideoNow();
};

const updateEntry = (url: string, patch: Partial<VideoHistoryEntry>) => {
  const { video, setVideo } = useOcioStore.getState();
  setVideo({
    history: video.history.map((entry) => (entry.url === url ? { ...entry, ...patch } : entry)),
  });
};

// Each watched video gets a label from Claude (Música, Tutorial, Podcast…) by its title and channel.
const labelVideo = async (entry: VideoHistoryEntry) => {
  if (entry.labelState) return;
  updateEntry(entry.url, { labelState: "pending" });
  const result: unknown = await fetch("/api/videos/classify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url: entry.url }),
  })
    .then((response) => (response.ok ? response.json() : null))
    .catch(() => null);
  if (!useOcioStore.getState().video.history.some((candidate) => candidate.url === entry.url))
    return;
  if (!isRecord(result)) return updateEntry(entry.url, { labelState: "" });
  const stored = useOcioStore
    .getState()
    .video.history.find((candidate) => candidate.url === entry.url);
  updateEntry(entry.url, {
    labelState: "done",
    label: typeof result.label === "string" ? result.label : "",
    title: (typeof result.title === "string" && result.title) || stored?.title,
    author: (typeof result.author === "string" && result.author) || stored?.author,
  });
};

export const openVideo = (raw: string) => {
  const video = parseVideo(raw);
  if (!video)
    return notify({
      kind: "error",
      title: "No reconozco ese link",
      body: "Sirven YouTube, Vimeo o un archivo .mp4/.webm.",
    });
  const { video: settings, setVideo } = useOcioStore.getState();
  const short =
    video.kind === "file"
      ? (video.url.split("/").pop() ?? "").slice(0, VIDEO_SHORT_NAME_CHARS)
      : (video.id ?? "");
  const previous = settings.history.find((entry) => entry.url === video.url);
  const entry: VideoHistoryEntry =
    previous?.labelState === "done"
      ? { ...previous, at: Date.now() }
      : {
          url: video.url,
          kind: video.kind,
          id: video.id,
          source: video.label,
          label: "",
          short,
          at: Date.now(),
        };
  setVideo({
    url: video.url,
    history: [entry, ...settings.history.filter((candidate) => candidate.url !== video.url)].slice(
      0,
      VIDEO_HISTORY_LIMIT,
    ),
  });
  rebuildPlayer(true);
  if (entry.labelState !== "done" && video.kind !== "file") void labelVideo(entry);
};
