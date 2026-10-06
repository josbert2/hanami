import { useEffect, useRef } from "react";
import { type MochiEntry, registerMochi } from "@/components/mochi/mochi-loop";

interface PlainMochiProps {
  className: string;
  id?: string;
  state: string;
  resolutionPx: number;
  color?: string;
  emote?: string;
  hasColorAttributes?: boolean;
}

// A Mochi canvas sized by the legacy CSS (no inline size), as the hero and the empty screen draw it.
export const PlainMochi = ({ className, id, state, resolutionPx, color = "", emote = "", hasColorAttributes = false }: PlainMochiProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const entryRef = useRef<MochiEntry | null>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const entry: MochiEntry = { canvas, state, color, emote, lookX: null, lookY: null, engine: null, appliedState: null, appliedColor: null, appliedEmote: null, drawnAt: 0, isVisible: true };
    entryRef.current = entry;
    return registerMochi(entry);
    // The entry is created once per canvas; later prop changes are written into it below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const entry = entryRef.current;
    if (entry) Object.assign(entry, { state, color, emote });
  }, [state, color, emote]);
  return (
    <canvas
      ref={canvasRef}
      className={`mochi ${className}`}
      id={id}
      data-mochi={state}
      data-mochi-color={hasColorAttributes ? color : undefined}
      data-mochi-emote={hasColorAttributes ? emote : undefined}
      width={resolutionPx}
      height={resolutionPx}
      aria-label="Mochi"
    />
  );
};
