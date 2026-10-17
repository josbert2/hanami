import { BorderBeam } from "border-beam";
import { useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { beamLook, type BeamState } from "@/components/composer/composer-beam";
import { appearanceText, useAppearanceStore } from "./appearance-store";

const STATES: { id: BeamState; label: string }[] = [
  { id: "working", label: "Trabajando" },
  { id: "approval", label: "Espera permiso" },
  { id: "done", label: "Terminó bien" },
  { id: "error", label: "Falló" },
  { id: "idle", label: "Sin corrida" },
];

// Ajustes → Movimiento: a sample composer with the beam as you set it, and the run states to try it in (with
// «Reacciona a la corrida» off every state looks the same: always on in your colors).
export const ComposerBeamPreview = () => {
  const { style, colors, isReacting, scheme } = useAppearanceStore(
    useShallow((state) => ({
      style: appearanceText(state.values, "composerBeam"),
      colors: appearanceText(state.values, "composerBeamColors"),
      isReacting: appearanceText(state.values, "composerBeamReact") === "on",
      scheme: state.values.scheme,
    })),
  );
  const [state, setState] = useState<BeamState>("working");
  return (
    <div className="beam-preview">
      <BorderBeam key={`${style}-${colors}`} className="composer-beam" {...beamLook({ style, colors, isReacting, scheme, state })}>
        <div className="beam-preview-box">
          <span className="beam-preview-text">Pídele algo a Mochi…</span>
          <span className="beam-preview-bar">
            <i>Medio</i>
            <i>Pide permiso</i>
            <b aria-hidden="true">↑</b>
          </span>
        </div>
      </BorderBeam>
      <div className="island-size beam-preview-states" role="radiogroup" aria-label="Estado de la corrida">
        {STATES.map((option) => (
          <button key={option.id} type="button" role="radio" aria-checked={state === option.id} aria-pressed={state === option.id} onClick={() => setState(option.id)}>
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
};
