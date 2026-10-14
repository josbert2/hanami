import { useEffect, useRef } from "react";
import { useShallow } from "zustand/react/shallow";
import { appearanceNumber, appearanceText, useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { RangeInput } from "@/components/settings/appearance/range-input";
import { SettingsRowText } from "@/components/settings/appearance/settings-row-text";
import { SwitchButton } from "@/components/settings/appearance/switch-button";
import { TABS_EMBER_OPTIONS } from "@/components/settings/appearance/appearance-constants";
import "@/vendor/glyph-ember.js";
import "@/styles/tabs-ember-section.css";

// A style's thumbnail: one still frame of that preset, drawn once (no animation in the settings grid).
const PresetPreview = ({ preset }: { preset: string }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const api = window.GlyphEmber;
    if (!canvas || !api || preset === "off") return;
    const instance = api.crear(canvas, { ...(api.PRESETS[preset] ?? {}), background: "#000000", glyphSize: 8, still: true, interactive: false, snuff: false, clickStoke: false });
    return () => instance.destroy();
  }, [preset]);
  return preset === "off" ? <span className="tabs-ember-preview is-off">Sin fondo</span> : <canvas ref={canvasRef} className="tabs-ember-preview" aria-hidden="true" />;
};

// Ajustes → Pestañas: Glyph Ember inside the active session tab, its style and how it moves.
export const TabsEmberSection = () => {
  const { values, setAppearance } = useAppearanceStore(useShallow((state) => ({ values: state.values, setAppearance: state.setAppearance })));
  const preset = appearanceText(values, "tabsEmber") || "off";
  const isOn = preset !== "off";
  const opacity = appearanceNumber(values, "tabsEmberOpacity");
  const glyph = appearanceNumber(values, "tabsEmberGlyph");
  const speed = appearanceNumber(values, "tabsEmberSpeed");
  return (
    <>
      <div className="settings-card tabs-ember-card">
        <div className="settings-row is-stacked">
          <SettingsRowText label="Fondo de la pestaña activa" hint="Glifos animados (Glyph Ember) detrás del título de la pestaña en la que estás." />
          <div className="tabs-ember-grid" role="radiogroup" aria-label="Estilo">
            {TABS_EMBER_OPTIONS.map((option) => (
              <button key={option.id} type="button" role="radio" aria-checked={option.id === preset} className="tabs-ember-option" onClick={() => setAppearance({ tabsEmber: option.id })}>
                <PresetPreview preset={option.id} />
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </div>
      {isOn ? (
        <div className="settings-card">
          <div className="settings-row">
            <SettingsRowText label="Quieto" hint="Un solo cuadro, sin animación." />
            <SwitchButton id="pref-tabs-ember-still" label="Quieto" isOn={appearanceText(values, "tabsEmberStill") === "on"} onToggle={() => setAppearance({ tabsEmberStill: appearanceText(values, "tabsEmberStill") === "on" ? "off" : "on" })} />
          </div>
          <div className="settings-row">
            <SettingsRowText label="Intensidad" hint="Cuánto se ve sobre la pestaña." />
            <div className="range-field">
              <output>{`${opacity}%`}</output>
              <RangeInput id="pref-tabs-ember-opacity" min={20} max={100} step={5} value={opacity} onValue={(value) => setAppearance({ tabsEmberOpacity: value })} />
            </div>
          </div>
          <div className="settings-row">
            <SettingsRowText label="Tamaño de los glifos" hint="Más chicos, más detalle." />
            <div className="range-field">
              <output>{`${glyph}px`}</output>
              <RangeInput id="pref-tabs-ember-glyph" min={6} max={14} step={1} value={glyph} onValue={(value) => setAppearance({ tabsEmberGlyph: value })} />
            </div>
          </div>
          <div className="settings-row">
            <SettingsRowText label="Velocidad" hint="Qué tan rápido se mueve." />
            <div className="range-field">
              <output>{`${(speed / 100).toFixed(1)}×`}</output>
              <RangeInput id="pref-tabs-ember-speed" min={30} max={200} step={10} value={speed} onValue={(value) => setAppearance({ tabsEmberSpeed: value })} />
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
};
