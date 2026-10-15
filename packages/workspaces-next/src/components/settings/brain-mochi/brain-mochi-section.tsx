import { useEffect, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { appearanceNumber, appearanceText, useAppearanceStore } from "@/components/settings/appearance/appearance-store";
import { RangeInput } from "@/components/settings/appearance/range-input";
import { SettingsRowText } from "@/components/settings/appearance/settings-row-text";
import { SwitchButton } from "@/components/settings/appearance/switch-button";
import { IslandCanvas } from "@/components/island/island-canvas";
import { CompanionBall, COMPANION_SIZES } from "@/components/island/mochi-companion";
import { islandMochiState } from "@/components/island/utils/island-mochi-state";
import { BALL_PRESETS } from "@/vendor/crystalized-ball/CrystalizedBall";
import "@/styles/mochi-companion.css";

const COMPANIONS = [
  { id: "off", label: "Ninguno" },
  { id: "crystal", label: "Esfera cristalina" },
];
const COMPANION_WHEN = [
  { id: "always", label: "Siempre" },
  { id: "active", label: "Solo en marcha" },
];
const COMPANION_SIZE_OPTIONS = [
  { id: "s", label: "Poco" },
  { id: "m", label: "Medio" },
  { id: "l", label: "Mucho" },
];
// What the preview can act out, with the line the island would show.
const SCENES = [
  { id: "rest", label: "En calma", activity: "Escribe abajo y despierta" },
  { id: "working", label: "Pensando", activity: "Leyendo el código…" },
  { id: "approval", label: "Pide permiso", activity: "Necesita tu permiso" },
  { id: "finished", label: "Terminó", activity: "Listo, cambios aplicados" },
  { id: "error", label: "Error", activity: "Algo falló al compilar" },
];
const MOCHI_PLACES = [
  { id: "over", label: "Encima" },
  { id: "side", label: "Al lado" },
  { id: "hide", label: "Se esconde" },
];
const DEMO_STEPS = ["Leyendo el código…", "Buscando en src/…", "Editando island.tsx", "Corriendo tsc", "Escribiendo la respuesta"];
const DEMO_STEP_MS = 1400;

// Ajustes → Cerebro de Mochi: Mochi's companion on its own, with a stage that acts out a run so you can tune it.
export const BrainMochiSection = () => {
  const { values, setAppearance } = useAppearanceStore(useShallow((state) => ({ values: state.values, setAppearance: state.setAppearance })));
  const companion = appearanceText(values, "mochiCompanion") || "off";
  const preset = appearanceText(values, "mochiCompanionPreset") || "plasma";
  const when = appearanceText(values, "mochiCompanionWhen") || "always";
  const size = appearanceText(values, "mochiCompanionSize") || "m";
  const mochiPlace = appearanceText(values, "mochiCompanionMochi") || "over";
  const isStateColor = appearanceText(values, "mochiCompanionStateColor") !== "off";
  const isCorner = appearanceText(values, "islandPlace") === "corner";
  const [scene, setScene] = useState("working");
  const [activity, setActivity] = useState("Leyendo el código…");
  const [steps, setSteps] = useState(0);
  const [isDemo, setIsDemo] = useState(false);

  // «Ver una corrida»: thinks through a few steps, then finishes.
  useEffect(() => {
    if (!isDemo) return;
    let index = 0;
    setScene("working");
    setActivity(DEMO_STEPS[0] ?? "");
    const timer = window.setInterval(() => {
      index++;
      if (index < DEMO_STEPS.length) return setActivity(DEMO_STEPS[index] ?? "");
      setScene("finished");
      setActivity("Listo, cambios aplicados");
      setIsDemo(false);
    }, DEMO_STEP_MS);
    return () => window.clearInterval(timer);
  }, [isDemo]);

  const pick = (id: string) => {
    setIsDemo(false);
    setScene(id);
    setActivity(SCENES.find((item) => item.id === id)?.activity ?? "");
  };
  const segmented = (label: string, current: string, options: { id: string; label: string }[], onPick: (id: string) => void) => (
    <div className="island-size" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <button key={option.id} type="button" role="radio" aria-checked={current === option.id} aria-pressed={current === option.id} onClick={() => onPick(option.id)}>
          {option.label}
        </button>
      ))}
    </div>
  );
  const open = COMPANION_SIZES[size] ?? COMPANION_SIZES.m;

  return (
    <>
      <div className="brain-stage">
        <div className="brain-stage-scene" data-state={scene} data-mochi={mochiPlace}>
          <span className="brain-stage-line">{activity}</span>
          <div className="brain-stage-pair">
            <span className={`brain-stage-bubble${companion !== "off" ? " has-ball" : ""}`} data-state={scene} style={{ "--open": open }}>
              {companion !== "off" ? (
                <span className={`brain-stage-ball${when === "always" ? " is-always" : ""}`}>
                  <CompanionBall state={scene} activity={activity} extraPulse={steps} />
                </span>
              ) : null}
              <IslandCanvas id="brain-mochi" state={islandMochiState(scene, "")} color="" emote="" stage="island" resolutionPx={96} style={{ width: 38, height: 38 }} />
            </span>
          </div>
        </div>
        <div className="brain-stage-controls">
          {SCENES.map((item) => (
            <button key={item.id} type="button" aria-pressed={!isDemo && scene === item.id} onClick={() => pick(item.id)}>
              {item.label}
            </button>
          ))}
          <button type="button" onClick={() => setSteps((count) => count + 1)}>
            Un paso
          </button>
          <button type="button" className="is-demo" aria-pressed={isDemo} onClick={() => setIsDemo(true)}>
            Ver una corrida
          </button>
        </div>
      </div>
      {!isCorner ? (
        <div className="settings-card">
          <div className="settings-row">
            <SettingsRowText label="Mochi está arriba, en el header" hint="El compañero vive dentro de la burbuja de la esquina. Pasa Mochi abajo a la derecha para verlo en el chat." />
            <button type="button" className="welcome-bg-reset" onClick={() => setAppearance({ islandPlace: "corner" })}>
              Pasar a la esquina
            </button>
          </div>
        </div>
      ) : null}
      <div className="settings-card">
        <div className="settings-row">
          <SettingsRowText label="Compañero" hint="La animación dentro de la burbuja de Mochi: se abre mientras piensa, chispea con cada paso y toma el color de cómo terminó." />
          {segmented("Compañero", companion, COMPANIONS, (id) => setAppearance({ mochiCompanion: id }))}
        </div>
        <div className="settings-row is-stacked">
          <SettingsRowText label="Estilo" hint="El color y el carácter de la esfera." />
          <div className="mochi-companion-presets" role="radiogroup" aria-label="Estilo del compañero">
            {Object.entries(BALL_PRESETS).map(([id, item]) => (
              <button key={id} type="button" role="radio" aria-checked={preset === id} onClick={() => setAppearance({ mochiCompanionPreset: id })}>
                <i style={{ background: item.color }}></i>
                {id}
              </button>
            ))}
          </div>
        </div>
        <div className="settings-row">
          <SettingsRowText label="Cuánto se abre" hint="Cuánto crece la burbuja cuando pasa algo, con la esfera adentro." />
          {segmented("Tamaño del compañero", size, COMPANION_SIZE_OPTIONS, (id) => setAppearance({ mochiCompanionSize: id }))}
        </div>
        <div className="settings-row">
          <SettingsRowText label="Mochi cuando se abre" hint="Encima de la esfera, a su lado a la izquierda o que se esconda y quede solo la esfera. En calma vuelve a su burbuja." />
          {segmented("Mochi cuando se abre", mochiPlace, MOCHI_PLACES, (id) => setAppearance({ mochiCompanionMochi: id }))}
        </div>
        <div className="settings-row">
          <SettingsRowText label="Intensidad" hint="Cuánto chispea y cuánto se sacude con cada paso." />
          <RangeInput id="brain-intensity" min={20} max={150} step={10} value={appearanceNumber(values, "mochiCompanionIntensity")} onValue={(value) => setAppearance({ mochiCompanionIntensity: value })} />
        </div>
        <div className="settings-row">
          <SettingsRowText label="Cuándo se ve" hint="Siempre (tenue detrás de Mochi en calma) o solo cuando pasa algo." />
          {segmented("Cuándo se ve el compañero", when, COMPANION_WHEN, (id) => setAppearance({ mochiCompanionWhen: id }))}
        </div>
        <div className="settings-row">
          <SettingsRowText label="Color según el estado" hint="Verde al terminar, ámbar al pedir permiso y rojo si hay un error." />
          <SwitchButton id="pref-mochiCompanionStateColor" label="Color según el estado" isOn={isStateColor} onToggle={() => setAppearance({ mochiCompanionStateColor: isStateColor ? "off" : "on" })} />
        </div>
      </div>
    </>
  );
};
