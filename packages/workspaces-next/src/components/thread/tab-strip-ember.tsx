import { useEffect, useLayoutEffect, useRef } from "react";
import { useShallow } from "zustand/react/shallow";
import type { TabBackground } from "@/api/types";
import { GradientCanvas } from "./gradient-tab-canvas";
import { appearanceText, useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { readEmberOptions } from "@/components/settings/tabs-ember/read-ember-options";
import "@/vendor/glyph-ember.js";
import "@/styles/tab-strip-ember.css";

interface GlyphEmberInstance {
  set: (options: Record<string, unknown>) => void;
  destroy: () => void;
}
interface GlyphEmberApi {
  crear: (canvas: HTMLCanvasElement, options: Record<string, unknown>) => GlyphEmberInstance;
  BASE: Record<string, string | number | boolean>;
  PRESETS: Record<string, Record<string, string | number | boolean>>;
}
declare global {
  interface Window {
    GlyphEmber?: GlyphEmberApi;
  }
}


const LIGHT_SOLID_LUMINANCE = 0.45;
const luminanceOf = (hex: string) => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

// Color gradients laid over the glyphs (Ajustes → Pestañas → Degradado): presets, or your two colors.
export const GRADIENT_PRESETS: Record<string, string[]> = {
  sunset: ["#FF5F6D", "#FFC371"],
  ocean: ["#2E3192", "#1BFFFF"],
  aurora: ["#00C389", "#7B3DFF", "#FF4F9A"],
  neon: ["#F72585", "#7209B7", "#4CC9F0"],
  fire: ["#FF2200", "#FF7A00", "#FFE45C"],
  pastel: ["#FBC2EB", "#A6C1EE"],
};
export const gradientCss = (name: string, a: string, b: string, angle: number) => {
  const colors = name === "custom" ? [a, b] : (GRADIENT_PRESETS[name] ?? [a, b]);
  return `linear-gradient(${angle}deg, ${colors.join(", ")})`;
};

// Ajustes → Apariencia → Fondo de las pestañas: Glyph Ember (~/root/personal/glyph-ember) inside the active session tab.
// `override`: the tab's workspace has its own background (its settings dialog); otherwise Ajustes → Pestañas.
export const TabStripEmber = ({ override = null }: { override?: TabBackground | null }) => {
  const generalPreset = useAppearanceStore((state) => appearanceText(state.values, "tabsEmber") || "off");
  const generalSource = useAppearanceStore((state) => appearanceText(state.values, "tabsBgSource") || "ember");
  const generalGradientType = useAppearanceStore((state) => appearanceText(state.values, "tabsGradientType") || "AURORA");
  const generalGradientPreset = useAppearanceStore((state) => appearanceText(state.values, "tabsGradientPreset"));
  const overrideKey = override ? JSON.stringify(override) : "";
  const source = override?.source ?? generalSource;
  const preset = override ? override.preset || "spirit" : generalPreset;
  const gradientType = override ? override.gradientType || "AURORA" : generalGradientType;
  const gradientPreset = override ? override.gradientPreset : generalGradientPreset;
  const generalSolidColor = useAppearanceStore((state) => appearanceText(state.values, "tabsSolidColor") || "#7B3DFF");
  const solidColor = override?.source === "solid" ? override.color || "#7B3DFF" : generalSolidColor;
  const gradientSpeed = useAppearanceStore((state) => Number(state.values.tabsGradientSpeed ?? 40));
  const isGradientSource = source === "gradient";
  const isSolidSource = source === "solid";
  const opacity = useAppearanceStore((state) => Number(state.values.tabsEmberOpacity ?? 60));
  const savedOptions = useAppearanceStore((state) => String(state.values.tabsEmberOptions ?? ""));
  const blur = useAppearanceStore((state) => Number(state.values.tabsEmberBlur ?? 0));
  const cover = useAppearanceStore((state) => appearanceText(state.values, "tabsEmberCover") || "none");
  const coverStrength = useAppearanceStore((state) => Number(state.values.tabsEmberCoverStrength ?? 55));
  const gradient = useAppearanceStore(useShallow((state) => ({
    name: appearanceText(state.values, "tabsEmberGradient") || "none",
    a: appearanceText(state.values, "tabsEmberGradientA") || "#FF4F9A",
    b: appearanceText(state.values, "tabsEmberGradientB") || "#3B9EFF",
    angle: Number(state.values.tabsEmberGradientAngle ?? 90),
    blend: appearanceText(state.values, "tabsEmberGradientBlend") || "color",
    strength: Number(state.values.tabsEmberGradientStrength ?? 80),
  })));
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // On a light solid color the tab's title turns dark, so it stays readable.
  const solidRef = useRef<HTMLSpanElement>(null);
  const isLightSolid = isSolidSource && luminanceOf(solidColor) * (opacity / 100) > LIGHT_SOLID_LUMINANCE;
  useLayoutEffect(() => {
    const tab = solidRef.current?.parentElement;
    if (!tab) return;
    tab.classList.toggle("is-light-solid", isLightSolid);
    return () => tab.classList.remove("is-light-solid");
  }, [isLightSolid, isSolidSource]);
  const instanceRef = useRef<GlyphEmberInstance | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const api = window.GlyphEmber;
    if (!canvas || !api || preset === "off" || isGradientSource || isSolidSource) return;
    // A workspace's own style starts from that preset as is; the general one keeps what was tuned in Ajustes.
    const options = readEmberOptions({ tabsEmber: preset, tabsEmberOptions: override ? "" : savedOptions });
    // The tab isn't a place to play with the cursor: its interactions stay in the settings preview.
    instanceRef.current = api.crear(canvas, { ...options, interactive: false, snuff: false, clickStoke: false });
    return () => {
      instanceRef.current?.destroy();
      instanceRef.current = null;
    };
  }, [preset, savedOptions, isGradientSource, isSolidSource, overrideKey]);

  if (!isGradientSource && !isSolidSource && preset === "off") return null;
  return (
    <>
      {isSolidSource ? (
        <span ref={solidRef} className="tab-strip-ember is-solid" aria-hidden="true" style={{ background: solidColor, opacity: opacity / 100 }} />
      ) : isGradientSource ? (
        <GradientCanvas type={gradientType} presetName={gradientPreset} speed={gradientSpeed} className="tab-strip-ember is-gradient" style={{ opacity: opacity / 100, filter: blur ? `blur(${blur}px)` : undefined }} />
      ) : (
        <canvas ref={canvasRef} className="tab-strip-ember" aria-hidden="true" style={{ opacity: opacity / 100, filter: blur ? `blur(${blur}px)` : undefined }} />
      )}
      {gradient.name !== "none" ? (
        <span
          className="tab-strip-gradient"
          aria-hidden="true"
          style={{ backgroundImage: gradientCss(gradient.name, gradient.a, gradient.b, gradient.angle), mixBlendMode: gradient.blend as React.CSSProperties["mixBlendMode"], opacity: gradient.strength / 100 }}
        />
      ) : null}
      {cover !== "none" ? <span className={`tab-strip-cover is-${cover}`} aria-hidden="true" style={{ "--cover": coverStrength / 100 } as React.CSSProperties} /> : null}
    </>
  );
};
