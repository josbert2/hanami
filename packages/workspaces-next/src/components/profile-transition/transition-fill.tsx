import { useEffect, useRef } from "react";
import { type BackgroundTemplate, BUILTIN_TEMPLATES } from "@/components/views/backgrounds/backgrounds-templates";
import { readImported, readUserTemplates } from "@/components/views/backgrounds/utils/read-saved-backgrounds";
import { SOLID_FILL } from "./profile-transition-constants";

// What a fill id points to: "bg:<background>" (its own values) or "tpl:<template>" (a template of Fondos).
const resolveFill = (fill: string): Pick<BackgroundTemplate, "backgroundId" | "values" | "speed"> | null => {
  if (fill.startsWith("bg:")) return { backgroundId: fill.slice(3), values: {}, speed: 1 };
  if (fill.startsWith("tpl:")) {
    const id = fill.slice(4);
    return [...BUILTIN_TEMPLATES, ...readUserTemplates()].find((template) => template.id === id) ?? null;
  }
  return null;
};

// The color that covers the screen: the profile's own (solid) or a live shader from Fondos.
export const TransitionFill = ({ fill, color }: { fill: string; color: string }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const shader = fill === SOLID_FILL ? null : resolveFill(fill);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !shader || !window.MochiPremium) return;
    readImported();
    const background = window.MochiPremium.mount(canvas, shader.backgroundId);
    if (!background) return;
    for (const [name, value] of Object.entries(shader.values)) background.set(name, value);
    background.setSpeed(shader.speed);
    return () => background.destroy();
  }, [shader?.backgroundId, fill]);
  return (
    <div className="pt-fill" style={{ background: color }}>
      {shader ? <canvas ref={canvasRef} className="pt-fill-canvas" aria-hidden="true" /> : null}
    </div>
  );
};
