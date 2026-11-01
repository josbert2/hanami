import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { NALA_PORTRAIT_PX, NALA_SPRITE_META_URL, NALA_SPRITE_URL } from "@/constants";
import type { NalaSpriteMeta } from "@/components/nala/nala-types";

const loadSprite = async () => {
  const [meta, image] = await Promise.all([
    fetch(NALA_SPRITE_META_URL).then((response): Promise<NalaSpriteMeta> => response.json()),
    new Promise<HTMLImageElement>((resolve, reject) => {
      const sheet = new Image();
      sheet.onload = () => resolve(sheet);
      sheet.onerror = reject;
      sheet.src = NALA_SPRITE_URL;
    }),
  ]);
  return { meta, image };
};

// First frame of whatever animation she is showing right now, from her real sprite sheet.
export const NalaPortrait = ({ anim }: { anim: string }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sprite = useQuery({ queryKey: ["nala-sprite"], queryFn: loadSprite, staleTime: Infinity });
  useEffect(() => {
    const context = canvasRef.current?.getContext("2d");
    if (!context || !sprite.data) return;
    const { meta, image } = sprite.data;
    const [cellWidth, cellHeight] = meta.cell;
    const row = (meta.animations[anim] ?? meta.animations.sit ?? { row: 0 }).row;
    context.imageSmoothingEnabled = false;
    context.clearRect(0, 0, NALA_PORTRAIT_PX, NALA_PORTRAIT_PX);
    context.drawImage(image, 0, row * cellHeight, cellWidth, cellHeight, 0, 0, NALA_PORTRAIT_PX, NALA_PORTRAIT_PX);
  }, [anim, sprite.data]);
  return <canvas ref={canvasRef} className="nala-portrait" width={NALA_PORTRAIT_PX} height={NALA_PORTRAIT_PX} aria-hidden="true" />;
};
