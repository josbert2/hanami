import { useEffect, useRef } from "react";
import { hexToUnitRgb } from "@/utils/hex-to-unit-rgb";
import { MOCHI_OUTFIT_THUMB_PX } from "./dialogs-constants";

const THUMB_SCALE = 2;
const THUMB_BOX = 0.6;
const THUMB_CENTER_Y = 0.62;
const THUMB_LOOK_X = 0.35;
const THUMB_SETTLE_SECONDS = 0.3;

// One still Mochi wearing an accessory, drawn once (like the Ropero of mochi.html).
const OutfitThumb = ({ outfit, color }: { outfit: string; color: string }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const library = window.MochiEngine;
    const extras = window.MochiExtras;
    const context = canvas?.getContext("2d");
    if (!canvas || !library || !extras || !context) return;
    const engine = new library.BotEngine();
    engine.bodyColor = color ? hexToUnitRgb(color) : null;
    if (outfit) extras.setOutfit(engine, outfit, { animated: false });
    engine.lookX = THUMB_LOOK_X;
    extras.update(engine, THUMB_SETTLE_SECONDS);
    const box = canvas.width * THUMB_BOX;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.save();
    context.translate((canvas.width - box) / 2, canvas.height * THUMB_CENTER_Y - box / 2);
    extras.draw(context, engine, box, box);
    context.restore();
  }, [outfit, color]);
  const resolution = MOCHI_OUTFIT_THUMB_PX * THUMB_SCALE;
  return <canvas ref={canvasRef} width={resolution} height={resolution} style={{ width: MOCHI_OUTFIT_THUMB_PX, height: MOCHI_OUTFIT_THUMB_PX }} aria-hidden="true" />;
};

interface MochiOutfitPickerProps {
  outfits: string[];
  color: string;
  onChange: (outfits: string[]) => void;
}

// The workspace Mochi's accessories, one per slot (head, face, neck, body) as mochi-extras.js wears them: a click puts
// one on (replacing the one in its slot) or takes it off.
export const MochiOutfitPicker = ({ outfits, color, onChange }: MochiOutfitPickerProps) => {
  const extras = window.MochiExtras;
  if (!extras) return null;
  const slotOf = (id: string) => extras.SLOT?.[id] ?? id;
  const toggle = (id: string) => {
    if (outfits.includes(id)) onChange(outfits.filter((worn) => worn !== id));
    else onChange([...outfits.filter((worn) => slotOf(worn) !== slotOf(id)), id]);
  };
  return (
    <div className="wss-mochi-outfits" role="group" aria-label="Accesorios de Mochi">
      <button type="button" className="wss-outfit" aria-pressed={outfits.length === 0} title="Sin accesorios" onClick={() => onChange([])}>
        <OutfitThumb outfit="" color={color} />
        <span>Ninguno</span>
      </button>
      {extras.OUTFITS.map((outfit) => (
        <button key={outfit.id} type="button" className="wss-outfit" data-wss-outfit={outfit.id} aria-pressed={outfits.includes(outfit.id)} title={outfit.name} onClick={() => toggle(outfit.id)}>
          <OutfitThumb outfit={outfit.id} color={color} />
          <span>{outfit.name}</span>
        </button>
      ))}
    </div>
  );
};
