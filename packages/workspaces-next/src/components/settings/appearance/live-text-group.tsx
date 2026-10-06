import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { workspacesQuery } from "@/api/queries";
import { useCurrentWorkspaceId } from "@/hooks/use-current-workspace";
import { readStoredText } from "@/utils/read-stored-text";
import {
  CURRENT_WORKSPACE_STORAGE_KEY,
  DEFAULT_WORKSPACE_COLOR,
  KOBRA_STREAM,
  STREAM_COLORS,
  STREAM_LEGACY_BLUR_PX,
  STREAM_MOTIONS,
  STREAM_SAMPLES,
  STREAM_SETTLE_MAX_MS,
  STREAM_INTENSITY_STEPS_PER_UNIT,
  STREAM_SETTLE_MIN_MS,
  STREAM_SETTLE_STEP_MS,
  STREAM_UNITS,
} from "./appearance-constants";
import type { AppearanceGroupProps } from "./appearance-group-props";
import { type AppearanceChanges, appearanceNumber, appearanceText, useAppearanceStore } from "./appearance-store";
import { RangeInput } from "./range-input";
import { SettingsRowText } from "./settings-row-text";
import { SwitchButton } from "./switch-button";
import { useNativeChange } from "./use-native-change";
import { playStreamPreview } from "./utils/play-stream-preview";
import { stopsFromColor } from "./utils/stops-from-color";

const ReplayIcon = () => (
  <svg viewBox="0 0 24 24" width="13" height="13">
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8"></path>
    <path d="M3 3v5h5"></path>
  </svg>
);

// Texto en vivo: motion, color, pace and how long the color takes to settle; every change replays the preview.
export const LiveTextGroup = ({ isSectionShown }: AppearanceGroupProps) => {
  const { values, setAppearance } = useAppearanceStore(useShallow((state) => ({ values: state.values, setAppearance: state.setAppearance })));
  const workspaceId = useCurrentWorkspaceId() ?? readStoredText(CURRENT_WORKSPACE_STORAGE_KEY);
  const workspaces = useQuery(workspacesQuery);
  const workspaceColor = workspaces.data?.find((workspace) => workspace.id === workspaceId)?.color;
  const previewRef = useRef<HTMLDivElement>(null);
  const customColorRef = useRef<HTMLInputElement>(null);
  const customTextRef = useRef<HTMLInputElement>(null);
  const [sample, setSample] = useState(0);
  const [customDraft, setCustomDraft] = useState("");
  const [customText, setCustomText] = useState("");
  const colorRef = useRef(workspaceColor);
  colorRef.current = workspaceColor;
  const draftRef = useRef(customDraft);
  draftRef.current = customDraft;
  const sampleRef = useRef(sample);
  sampleRef.current = sample;

  const replay = () => {
    if (previewRef.current) playStreamPreview(previewRef.current, draftRef.current.trim() || STREAM_SAMPLES[sampleRef.current]?.text || "", colorRef.current);
  };
  const changeAndReplay = (changes: AppearanceChanges) => {
    setAppearance(changes);
    replay();
  };

  useEffect(() => {
    replay();
  }, []);
  useNativeChange(customColorRef, replay);
  useNativeChange(customTextRef, () => {
    setCustomText(draftRef.current);
    replay();
  });

  const motion = appearanceText(values, "streamMotion");
  const unit = appearanceText(values, "streamUnit");
  const speed = appearanceNumber(values, "streamSpeed");
  const settle = appearanceNumber(values, "streamSettle");
  const intensity = appearanceNumber(values, "streamIntensity");
  const blur = Number(values.streamBlurPx) || (values.streamBlur === "on" ? STREAM_LEGACY_BLUR_PX : 0);
  const isClassic = motion === "classic";
  const speedText = `${speed} ${unit === "char" ? "letras/s" : "pal/s"}`;

  const pickSample = (index: number) => {
    setSample(index);
    setCustomDraft("");
    setCustomText("");
    sampleRef.current = index;
    draftRef.current = "";
    replay();
  };

  return (
    <section className="settings-group" data-settings-section="appearance" hidden={!isSectionShown("appearance")}>
      <h2>Texto en vivo</h2>
      <div className="settings-card">
        <div className="settings-row is-stacked">
          <div className="type-head">
            <SettingsRowText label="Cómo entran las respuestas de Claude" hint="Palabra por palabra, pasando por el color antes de asentarse." />
            <div className="stream-head-actions">
              <button type="button" className="ghost stream-replay" id="stream-kobra" title="20 palabras/s, 180 ms, solo opacidad y color" onClick={() => changeAndReplay(KOBRA_STREAM)}>
                Igual a Kobra
              </button>
              <button type="button" className="ghost stream-replay" id="stream-replay" onClick={replay}>
                <ReplayIcon />
                Repetir
              </button>
            </div>
          </div>
          <div className="stream-preview message-assistant" id="stream-preview" aria-live="off" ref={previewRef}></div>
          <div className="stream-texts">
            <div className="loader-families" id="stream-samples" role="tablist" aria-label="Texto de ejemplo">
              {STREAM_SAMPLES.map((option, index) => (
                <button key={option.label} type="button" className="loader-family" data-stream-sample={index} aria-selected={!customText.trim() && index === sample} onClick={() => pickSample(index)}>
                  {option.label}
                </button>
              ))}
            </div>
            <input type="text" className="stream-custom-text" id="stream-custom-text" placeholder="O pega tu propio texto…" autoComplete="off" ref={customTextRef} value={customDraft} onChange={(event) => setCustomDraft(event.target.value)} />
          </div>
          <div className="loader-families" id="stream-motions" role="radiogroup" aria-label="Movimiento">
            {STREAM_MOTIONS.map((option) => (
              <button key={option.id} type="button" role="radio" className="loader-family" data-stream-motion={option.id} aria-checked={option.id === motion} aria-selected={option.id === motion} onClick={() => changeAndReplay({ streamMotion: option.id })}>
                {option.label}
              </button>
            ))}
          </div>
        </div>
        <div className="settings-row" data-stream-tuning="" hidden={isClassic}>
          <SettingsRowText label="Intensidad" hint="Cuánto se mueve cada palabra al entrar." />
          <div className="range-field">
            <output id="out-stream-intensity">{`${intensity}×`}</output>
            <RangeInput id="pref-stream-intensity" min={0.4} max={2} step={0.1} value={intensity} onValue={(value) => setAppearance({ streamIntensity: Math.round(value * STREAM_INTENSITY_STEPS_PER_UNIT) / STREAM_INTENSITY_STEPS_PER_UNIT })} onCommit={replay} />
          </div>
        </div>
        <div className="settings-row" data-stream-tuning="" hidden={isClassic}>
          <SettingsRowText label="Unidad" hint="Entra de a palabras o de a letras." />
          <div className="loader-families stream-units" id="stream-units" role="tablist" aria-label="Unidad">
            {STREAM_UNITS.map((option) => (
              <button key={option.id} type="button" className="loader-family" data-stream-unit={option.id} aria-selected={unit === option.id} onClick={() => changeAndReplay({ streamUnit: option.id })}>
                {option.label}
              </button>
            ))}
          </div>
        </div>
        <div className="settings-row" data-stream-tuning="" hidden={isClassic}>
          <SettingsRowText label="Color" hint="El del workspace, el acento del tema o uno fijo." />
          <div className="stream-colors-field">
            <div className="loader-colors" id="stream-colors">
              {STREAM_COLORS.map((color) => {
                const stops = color.stops ?? stopsFromColor(color.base ?? workspaceColor ?? DEFAULT_WORKSPACE_COLOR);
                return (
                  <button
                    key={color.id}
                    type="button"
                    className={color.id === values.streamColor ? "loader-color is-on" : "loader-color"}
                    data-stream-color={color.id}
                    style={{ "--swatch": `linear-gradient(135deg, ${stops.join(", ")})` }}
                    aria-label={color.label}
                    title={color.label}
                    onClick={() => changeAndReplay({ streamColor: color.id })}
                  ></button>
                );
              })}
            </div>
            <label className="stream-custom-color" title="Elegir otro color">
              +
              <input type="color" id="stream-custom-color" ref={customColorRef} value={appearanceText(values, "streamCustom")} aria-label="Elegir otro color" onChange={(event) => setAppearance({ streamCustom: event.target.value, streamColor: "custom" })} />
            </label>
          </div>
        </div>
        <div className="settings-row" data-stream-tuning="" hidden={isClassic}>
          <SettingsRowText label="Velocidad" hint="Palabras por segundo. Si llega mucho de golpe, se apura sola." />
          <div className="range-field">
            <output id="out-stream-speed">{speedText}</output>
            <RangeInput id="pref-stream-speed" min={6} max={60} step={1} value={speed} onValue={(value) => setAppearance({ streamSpeed: value })} onCommit={replay} />
          </div>
        </div>
        <div className="settings-row" data-stream-tuning="" hidden={isClassic}>
          <SettingsRowText label="Tiempo del color" hint="Cuánto tarda cada palabra en pasar del degradado al blanco." />
          <div className="stream-settle">
            <button type="button" className="stream-step" data-stream-step={-STREAM_SETTLE_STEP_MS} aria-label="30 ms más rápido" onClick={() => changeAndReplay({ streamSettle: Math.max(STREAM_SETTLE_MIN_MS, settle - STREAM_SETTLE_STEP_MS) })}>
              −30
            </button>
            <div className="range-field">
              <output id="out-stream-settle">{`${settle} ms`}</output>
              <RangeInput id="pref-stream-settle" min={120} max={3000} step={10} value={settle} onValue={(value) => setAppearance({ streamSettle: value })} onCommit={replay} />
            </div>
            <button type="button" className="stream-step" data-stream-step={STREAM_SETTLE_STEP_MS} aria-label="30 ms más lento" onClick={() => changeAndReplay({ streamSettle: Math.min(STREAM_SETTLE_MAX_MS, settle + STREAM_SETTLE_STEP_MS) })}>
              +30
            </button>
          </div>
        </div>
        <div className="settings-row" data-stream-tuning="" hidden={isClassic}>
          <SettingsRowText label="Punto que late" hint="Un punto que va pegado a la palabra que está llegando." />
          <SwitchButton id="pref-stream-dot" label="Punto que late" isOn={values.streamDot === "on"} onToggle={() => changeAndReplay({ streamDot: values.streamDot === "on" ? "off" : "on" })} />
        </div>
        <div className="settings-row" data-stream-tuning="" hidden={isClassic}>
          <SettingsRowText label="Difuminado" hint="Cuán borrosa llega cada palabra antes de enfocarse. 0 lo apaga." />
          <div className="range-field">
            <output id="out-stream-blur">{`${blur} px`}</output>
            <RangeInput id="pref-stream-blur" min={0} max={16} step={1} value={blur} onValue={(value) => setAppearance({ streamBlurPx: value, streamBlur: "off" })} onCommit={replay} />
          </div>
        </div>
      </div>
    </section>
  );
};
