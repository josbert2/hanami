import { useEffect, useRef } from "react";
import { type MochiEntry, registerMochi } from "./mochi-loop";

interface MochiProps {
  state?: string;
  color?: string;
  emote?: string;
  outfit?: string;
  sizePx: number;
  resolutionPx?: number;
  lookX?: number | null;
  lookY?: number | null;
  className?: string;
  onClick?: () => void;
}

export const Mochi = ({ state = "idle", color = "", emote = "", outfit = "", sizePx, resolutionPx = sizePx * 2, lookX = null, lookY = null, className, onClick }: MochiProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const entryRef = useRef<MochiEntry | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const entry: MochiEntry = { canvas, state, color, emote, outfit, lookX, lookY, engine: null, appliedState: null, appliedColor: null, appliedEmote: null, drawnAt: 0, isVisible: true };
    entryRef.current = entry;
    return registerMochi(entry);
    // The entry is created once per canvas; later prop changes are written into it below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const entry = entryRef.current;
    if (entry) Object.assign(entry, { state, color, emote, outfit, lookX, lookY });
  }, [state, color, emote, outfit, lookX, lookY]);

  return <canvas ref={canvasRef} className={className ? `mochi ${className}` : "mochi"} data-mochi={state} width={resolutionPx} height={resolutionPx} style={{ width: sizePx, height: sizePx }} onClick={onClick} />;
};
