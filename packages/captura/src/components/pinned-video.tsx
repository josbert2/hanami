import { Pause, Play, RotateCcw, RotateCw } from "lucide-react";
import { useRef, useState } from "react";
import { CardAction } from "@/components/card-action";
import { PIN_VIDEO_SEEK_S } from "@/constants";
import { cn } from "@/utils/cn";

interface PinnedVideoProps {
  source: string;
  areControlsVisible: boolean;
  onReady: () => void;
}

export const PinnedVideo = ({ source, areControlsVisible, onReady }: PinnedVideoProps) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);

  const seekBy = (seconds: number) => {
    const video = videoRef.current;
    if (video) video.currentTime = Math.max(0, Math.min(video.duration || 0, video.currentTime + seconds));
  };
  const togglePlayback = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) void video.play();
    else video.pause();
  };

  return (
    <>
      <video
        ref={videoRef}
        src={source}
        playsInline
        data-tauri-drag-region
        onLoadedData={onReady}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onTimeUpdate={(event) => setProgress(event.currentTarget.duration ? event.currentTarget.currentTime / event.currentTarget.duration : 0)}
        className="h-full w-full bg-zinc-950 object-contain"
      />
      <div
        className={cn(
          "hud absolute right-2 bottom-2 left-2 flex items-center gap-1 rounded-full p-1 transition-opacity",
          areControlsVisible ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      >
        <CardAction label={`Retroceder ${PIN_VIDEO_SEEK_S} s`} icon={<RotateCcw />} onClick={() => seekBy(-PIN_VIDEO_SEEK_S)} />
        <CardAction label={isPlaying ? "Pausar" : "Reproducir"} icon={isPlaying ? <Pause /> : <Play />} onClick={togglePlayback} />
        <CardAction label={`Adelantar ${PIN_VIDEO_SEEK_S} s`} icon={<RotateCw />} onClick={() => seekBy(PIN_VIDEO_SEEK_S)} />
        <input
          type="range"
          title="Posición"
          min={0}
          max={1}
          step={0.001}
          value={progress}
          onChange={(event) => {
            const video = videoRef.current;
            if (video?.duration) video.currentTime = Number(event.target.value) * video.duration;
          }}
          className="mx-2 flex-1 accent-sky-500"
        />
      </div>
    </>
  );
};
