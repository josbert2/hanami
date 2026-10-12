import { useEffect, useRef } from "react";
import type { CaptureRecord } from "@/types";
import { captureUrl } from "@/utils/capture-url";
import { formatDuration } from "@/utils/format-duration";

interface CaptureThumbnailProps {
  record: CaptureRecord;
  isPlaying?: boolean;
}

export const CaptureThumbnail = ({ record, isPlaying }: CaptureThumbnailProps) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const source = captureUrl(record.id, record.version);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (isPlaying) void video.play().catch(() => undefined);
    else video.pause();
  }, [isPlaying]);

  if (record.kind !== "recording") {
    return (
      <>
        <div className="checkerboard absolute inset-0" />
        <img src={source} alt={record.name} draggable={false} className="absolute inset-0 h-full w-full object-contain" />
      </>
    );
  }
  return (
    <>
      <div className="absolute inset-0 bg-zinc-950" />
      <video ref={videoRef} src={`${source}#t=0.1`} muted loop playsInline preload="metadata" className="absolute inset-0 h-full w-full object-contain" />
      <span className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-zinc-950/75 px-2 py-0.5 text-caption font-semibold text-white tabular-nums">
        {formatDuration(record.durationMs)}
      </span>
    </>
  );
};
