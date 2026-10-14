import { useEffect, useRef } from "react";
import { appearanceText, useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import "@/vendor/glyph-ember.js";
import "@/styles/tab-strip-ember.css";

interface GlyphEmberInstance {
  set: (options: Record<string, unknown>) => void;
  destroy: () => void;
}
interface GlyphEmberApi {
  crear: (canvas: HTMLCanvasElement, options: Record<string, unknown>) => GlyphEmberInstance;
  PRESETS: Record<string, Record<string, unknown>>;
}
declare global {
  interface Window {
    GlyphEmber?: GlyphEmberApi;
  }
}

// What it draws on: black, so with `screen` blending only the glyphs show over the strip, whatever the theme.
const STRIP_OPTIONS = { background: "#000000", glyphSize: 9, fps: 30, quality: 1, interactive: false, snuff: false, clickStoke: false };

// Ajustes → Apariencia → Fondo de las pestañas: Glyph Ember (~/root/personal/glyph-ember) inside the active session tab.
export const TabStripEmber = () => {
  const preset = useAppearanceStore((state) => appearanceText(state.values, "tabsEmber") || "off");
  const isStill = useAppearanceStore((state) => appearanceText(state.values, "tabsEmberStill") === "on");
  const opacity = useAppearanceStore((state) => Number(state.values.tabsEmberOpacity ?? 60));
  const glyph = useAppearanceStore((state) => Number(state.values.tabsEmberGlyph ?? 9));
  const speed = useAppearanceStore((state) => Number(state.values.tabsEmberSpeed ?? 100));
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const instanceRef = useRef<GlyphEmberInstance | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const api = window.GlyphEmber;
    if (!canvas || !api || preset === "off") return;
    instanceRef.current = api.crear(canvas, { ...STRIP_OPTIONS, ...(api.PRESETS[preset] ?? {}), background: "#000000", still: isStill, glyphSize: glyph, speed: speed / 100 });
    return () => {
      instanceRef.current?.destroy();
      instanceRef.current = null;
    };
  }, [preset, isStill, glyph, speed]);

  if (preset === "off") return null;
  return <canvas ref={canvasRef} className="tab-strip-ember" aria-hidden="true" style={{ opacity: opacity / 100 }} />;
};
