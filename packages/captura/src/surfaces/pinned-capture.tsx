import { LogicalSize } from "@tauri-apps/api/dpi";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Copy, Link2, Lock, Minus, Pencil, Plus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api } from "@/api";
import { CardAction } from "@/components/card-action";
import { PinnedVideo } from "@/components/pinned-video";
import { PIN_MAX_ZOOM, PIN_MIN_OPACITY, PIN_MIN_ZOOM, PIN_ZOOM_STEP } from "@/constants";
import { useTauriEvent } from "@/hooks/use-tauri-event";
import { captureUrl } from "@/utils/capture-url";
import { clamp } from "@/utils/clamp";
import { cn } from "@/utils/cn";

const currentWindow = getCurrentWindow();
const captureId = currentWindow.label.slice("pin-".length);
const pinOpenedAt = Date.now();

export const PinnedCapture = () => {
  const [opacity, setOpacity] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [isLocked, setIsLocked] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isRecording, setIsRecording] = useState<boolean | null>(null);
  const baseSizeRef = useRef({ width: window.innerWidth, height: window.innerHeight });

  useEffect(() => {
    baseSizeRef.current = { width: window.innerWidth, height: window.innerHeight };
    void api.getCapture(captureId).then((record) => setIsRecording(record?.kind === "recording"));
  }, []);

  useTauriEvent("pins-unlocked", () => setIsLocked(false));

  const applyZoom = (nextZoom: number) => {
    const clampedZoom = clamp(nextZoom, PIN_MIN_ZOOM, PIN_MAX_ZOOM);
    setZoom(clampedZoom);
    void currentWindow.setSize(new LogicalSize(baseSizeRef.current.width * clampedZoom, baseSizeRef.current.height * clampedZoom));
  };

  const lock = () => {
    setIsLocked(true);
    void currentWindow.setIgnoreCursorEvents(true);
  };

  return (
    <div
      className="relative h-full w-full overflow-hidden rounded-xxlarge ring-1 ring-black/20"
      style={{ opacity }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onWheel={(event) => {
        if (event.ctrlKey) applyZoom(zoom + (event.deltaY < 0 ? PIN_ZOOM_STEP : -PIN_ZOOM_STEP));
      }}
    >
      {isRecording === true && (
        <PinnedVideo source={captureUrl(captureId, pinOpenedAt)} areControlsVisible={isHovered && !isLocked} onReady={() => void currentWindow.show()} />
      )}
      {isRecording === false && (
        <img
          src={captureUrl(captureId, pinOpenedAt)}
          alt=""
          draggable={false}
          onLoad={() => void currentWindow.show()}
          data-tauri-drag-region
          className="h-full w-full object-cover"
        />
      )}
      <div
        className={cn(
          "hud absolute top-2 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full p-1 transition-opacity",
          isHovered && !isLocked ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      >
        <CardAction label="Cerrar" icon={<X />} onClick={() => void currentWindow.close()} />
        {!isRecording && <CardAction label="Editar" icon={<Pencil />} onClick={() => void api.openEditor(captureId)} />}
        <CardAction label="Copiar al portapapeles" icon={<Copy />} onClick={() => void api.copy(captureId)} />
        <CardAction label="Copiar enlace para compartir" icon={<Link2 />} onClick={() => void api.createShare(captureId).catch(() => undefined)} />
        <CardAction label="Bloquear (los clics pasan a través)" icon={<Lock />} onClick={lock} />
        <CardAction label="Alejar" icon={<Minus />} onClick={() => applyZoom(zoom - PIN_ZOOM_STEP)} />
        <CardAction label="Acercar" icon={<Plus />} onClick={() => applyZoom(zoom + PIN_ZOOM_STEP)} />
        <input
          type="range"
          title="Opacidad"
          min={PIN_MIN_OPACITY}
          max={1}
          step={0.05}
          value={opacity}
          onChange={(event) => setOpacity(Number(event.target.value))}
          className="mx-1 w-20 accent-sky-500"
        />
      </div>
    </div>
  );
};
