import { type CSSProperties, useEffect, useRef } from "react";
import { type MochiEntry, type MochiStage, registerMochi } from "@/components/mochi/mochi-loop";

interface IslandCanvasProps {
  id: string;
  state: string;
  color: string;
  emote: string;
  outfit?: string;
  stage?: MochiStage;
  resolutionPx: number;
  style: CSSProperties;
}

// The island's Mochis carry an inline size (and the pill's one a negative margin) and their color as data
// attributes, like the legacy canvases; drawn by the shared Mochi loop.
export const IslandCanvas = ({ id, state, color, emote, outfit = "", stage, resolutionPx, style }: IslandCanvasProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const entryRef = useRef<MochiEntry | null>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const entry: MochiEntry = { canvas, state, color, emote, outfit, stage, lookX: null, lookY: null, engine: null, appliedState: null, appliedColor: null, appliedEmote: null, drawnAt: 0, isVisible: true };
    entryRef.current = entry;
    return registerMochi(entry);
    // The entry is created once per canvas; later prop changes are written into it below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const entry = entryRef.current;
    if (entry) Object.assign(entry, { state, color, emote, outfit });
  }, [state, color, emote, outfit]);
  return <canvas ref={canvasRef} className="mochi" id={id} data-mochi={state} data-mochi-color={color} data-mochi-emote={emote} width={resolutionPx} height={resolutionPx} style={style} />;
};
