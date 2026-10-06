import { useEffect, useRef } from "react";
import { type MochiEntry, registerMochi } from "@/components/mochi/mochi-loop";

interface StudioMochiProps {
  name: string;
  sizePx: number;
}

// The legacy studioMochi: a decorative canvas at twice its CSS size, drawn by the shared Mochi loop.
export const StudioMochi = ({ name, sizePx }: StudioMochiProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const entryRef = useRef<MochiEntry | null>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const entry: MochiEntry = { canvas, state: name, color: "", emote: "", lookX: null, lookY: null, engine: null, appliedState: null, appliedColor: null, appliedEmote: null, drawnAt: 0, isVisible: true };
    entryRef.current = entry;
    return registerMochi(entry);
    // The entry is created once per canvas; a new state name is written into it below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (entryRef.current) entryRef.current.state = name;
  }, [name]);
  return <canvas ref={canvasRef} className="mochi" data-mochi={name} width={sizePx * 2} height={sizePx * 2} style={{ width: sizePx, height: sizePx }} aria-hidden="true" />;
};
