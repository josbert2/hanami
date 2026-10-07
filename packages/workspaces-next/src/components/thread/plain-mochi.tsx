import { type RefObject, useEffect, useRef } from "react";
import { type MochiEntry, type MochiStage, registerMochi } from "@/components/mochi/mochi-loop";

interface PlainMochiProps {
  className?: string;
  id?: string;
  state: string;
  resolutionPx: number;
  sizePx?: number;
  color?: string;
  emote?: string;
  outfit?: string;
  stage?: MochiStage;
  hasColorAttributes?: boolean;
  ariaLabel?: string | null;
  entryRef?: RefObject<MochiEntry | null>;
  onClick?: () => void;
  onMouseOver?: () => void;
}

// A Mochi canvas as the legacy markup draws it: sized by the CSS unless a size is given, with its color and mood
// in data attributes when asked. The hero reaches its engine through entryRef.
export const PlainMochi = ({ className, id, state, resolutionPx, sizePx, color = "", emote = "", outfit = "", stage, hasColorAttributes = false, ariaLabel = "Mochi", entryRef, onClick, onMouseOver }: PlainMochiProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ownEntryRef = useRef<MochiEntry | null>(null);
  const sharedEntryRef = entryRef ?? ownEntryRef;
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const entry: MochiEntry = { canvas, state, color, emote, outfit, stage, lookX: null, lookY: null, engine: null, appliedState: null, appliedColor: null, appliedEmote: null, drawnAt: 0, isVisible: true };
    sharedEntryRef.current = entry;
    const unregister = registerMochi(entry);
    return () => {
      unregister();
      sharedEntryRef.current = null;
    };
    // The entry is created once per canvas; later prop changes are written into it below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const entry = sharedEntryRef.current;
    if (entry) Object.assign(entry, { state, color, emote, outfit });
  }, [sharedEntryRef, state, color, emote, outfit]);
  return (
    <canvas
      ref={canvasRef}
      className={className ? `mochi ${className}` : "mochi"}
      id={id}
      data-mochi={state}
      data-mochi-color={hasColorAttributes ? color : undefined}
      data-mochi-emote={hasColorAttributes ? emote : undefined}
      width={resolutionPx}
      height={resolutionPx}
      style={sizePx ? { width: sizePx, height: sizePx } : undefined}
      aria-label={ariaLabel ?? undefined}
      onClick={onClick}
      onMouseOver={onMouseOver}
    />
  );
};
