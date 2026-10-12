import { getCurrentWindow } from "@tauri-apps/api/window";
import { VideoOff, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api } from "@/api";
import { CardAction } from "@/components/card-action";
import { CAMERA_PREVIEW_CONSTRAINTS } from "@/constants";

export const CameraBubble = () => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [hasFailed, setHasFailed] = useState(false);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let isCancelled = false;
    navigator.mediaDevices
      .getUserMedia({ video: CAMERA_PREVIEW_CONSTRAINTS, audio: false })
      .then((cameraStream) => {
        if (isCancelled) {
          cameraStream.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = cameraStream;
        if (videoRef.current) videoRef.current.srcObject = cameraStream;
      })
      .catch(() => setHasFailed(true))
      .finally(() => void getCurrentWindow().show());
    return () => {
      isCancelled = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  return (
    <div data-tauri-drag-region className="group relative h-full w-full overflow-hidden rounded-full bg-zinc-900 shadow-[0_8px_24px_rgb(0_0_0/0.4)] ring-2 ring-white/80">
      {hasFailed ? (
        <div data-tauri-drag-region className="grid h-full place-items-center p-6 text-center text-callout text-zinc-300">
          <span className="flex flex-col items-center gap-2 [&>svg]:size-6">
            <VideoOff />
            No se pudo abrir la cámara
          </span>
        </div>
      ) : (
        <video ref={videoRef} autoPlay muted playsInline data-tauri-drag-region className="h-full w-full -scale-x-100 object-cover" />
      )}
      <CardAction
        label="Apagar la cámara"
        icon={<X />}
        className="absolute top-[14%] right-[14%] opacity-0 transition-opacity group-hover:opacity-100"
        onClick={() => void api.getSettings().then((settings) => api.setSettings({ ...settings, recordCamera: false })).then(() => api.setCameraPreview(false))}
      />
    </div>
  );
};
