import { useEffect } from "react";
import { useIslandExtrasStore } from "@/components/island/island-extras-store";
import { isRecord } from "../utils/is-record";
import { STATIONS, WATER_CHECK_MS } from "./ocio-constants";
import { useOcioStore } from "./ocio-store";
import { nextStation, stationLabel, togglePlay } from "./music-player";
import { flushPosition, rebuildPlayer, rememberPosition } from "./video-player";
import { checkWater, drankWater, muteWater, snoozeWater } from "./water-reminder";

const parseMessage = (data: unknown): unknown => {
  if (typeof data !== "string") return data;
  try {
    return JSON.parse(data);
  } catch {
    return null;
  }
};

// YouTube and Vimeo report the time of the video in Video over postMessage.
const onPlayerMessage = (event: MessageEvent) => {
  const iframe = document.querySelector<HTMLIFrameElement>("#surface-video .ocio-player iframe");
  if (!iframe || event.source !== iframe.contentWindow) return;
  const data = parseMessage(event.data);
  if (!isRecord(data)) return;
  const url = useOcioStore.getState().video.url;
  const hostname = new URL(event.origin).hostname;
  if (
    /youtube\.com$/.test(hostname) &&
    data.event === "infoDelivery" &&
    isRecord(data.info) &&
    data.info.currentTime !== undefined
  )
    rememberPosition(url, data.info.currentTime, data.info.duration);
  else if (/vimeo\.com$/.test(hostname)) {
    if (data.event === "ready")
      iframe.contentWindow?.postMessage(
        JSON.stringify({ method: "addEventListener", value: "timeupdate" }),
        "*",
      );
    if (data.event === "timeupdate" && isRecord(data.data))
      rememberPosition(url, data.data.seconds, data.data.duration);
  }
};

const publishMusic = () => {
  const { music, isPlaying, hasPlayed } = useOcioStore.getState();
  const station = STATIONS.find((candidate) => candidate.id === music.stationId) ?? STATIONS[0];
  useIslandExtrasStore.setState({
    music: {
      isActive: hasPlayed,
      isPlaying,
      label: station ? stationLabel(station, music.track) : "",
    },
  });
  document.documentElement.dataset.musicPlaying = String(isPlaying);
};

// Ocio's background work, once for the app: the water check, the video's saved position, and what the island shows
// (the water notice and, once you started something, the music controls).
export const useOcio = () => {
  useEffect(() => {
    rebuildPlayer(false);
    publishMusic();
    useIslandExtrasStore.setState({
      onWater: (choice) => (choice === "drank" ? drankWater() : choice === "mute" ? muteWater() : snoozeWater()),
      onMusic: (command) =>
        command === "toggle" ? togglePlay() : nextStation(command === "next" ? 1 : -1),
    });
    const unsubscribe = useOcioStore.subscribe((state, previous) => {
      if (
        state.music !== previous.music ||
        state.isPlaying !== previous.isPlaying ||
        state.hasPlayed !== previous.hasPlayed
      )
        publishMusic();
    });
    const waterTimer = window.setInterval(checkWater, WATER_CHECK_MS);
    window.addEventListener("message", onPlayerMessage);
    window.addEventListener("pagehide", flushPosition);
    return () => {
      unsubscribe();
      window.clearInterval(waterTimer);
      window.removeEventListener("message", onPlayerMessage);
      window.removeEventListener("pagehide", flushPosition);
    };
  }, []);
};
