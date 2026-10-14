import { useEffect, useRef } from "react";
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


// Ajustes → Apariencia → Fondo de las pestañas: Glyph Ember (~/root/personal/glyph-ember) inside the active session tab.
export const TabStripEmber = () => {
  const preset = useAppearanceStore((state) => appearanceText(state.values, "tabsEmber") || "off");
  const isStill = useAppearanceStore((state) => appearanceText(state.values, "tabsEmberStill") === "on");
  const opacity = useAppearanceStore((state) => Number(state.values.tabsEmberOpacity ?? 60));
  const savedOptions = useAppearanceStore((state) => String(state.values.tabsEmberOptions ?? ""));
  const cover = useAppearanceStore((state) => appearanceText(state.values, "tabsEmberCover") || "none");
  const coverStrength = useAppearanceStore((state) => Number(state.values.tabsEmberCoverStrength ?? 55));
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const instanceRef = useRef<GlyphEmberInstance | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const api = window.GlyphEmber;
    if (!canvas || !api || preset === "off") return;
    const options = readEmberOptions({ tabsEmber: preset, tabsEmberOptions: savedOptions });
    // The tab isn't a place to play with the cursor: its interactions stay in the settings preview.
    instanceRef.current = api.crear(canvas, { ...options, ...(isStill ? { still: true } : {}), interactive: false, snuff: false, clickStoke: false });
    return () => {
      instanceRef.current?.destroy();
      instanceRef.current = null;
    };
  }, [preset, isStill, savedOptions]);

  if (preset === "off") return null;
  return (
    <>
      <canvas ref={canvasRef} className="tab-strip-ember" aria-hidden="true" style={{ opacity: opacity / 100 }} />
      {cover !== "none" ? <span className={`tab-strip-cover is-${cover}`} aria-hidden="true" style={{ "--cover": coverStrength / 100 } as React.CSSProperties} /> : null}
    </>
  );
};
