import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CSS_LOADER_FAMILIES } from "@/components/settings/appearance/appearance-constants";
import { DemoApp } from "./demo-app";
import { DEMO_FRAMES, DEMO_SPEEDS, DEMO_STEP_MS, DEMO_TASK_STEP_FACTOR, STATE_INFO, STATE_KEYS, STATE_PALETTES } from "./states-constants";
import { applyStudio, loadStudioTemplate, pickStudioPalette, setDemoOpen, setDemoSpeed, setDraftValue } from "./states-store";
import type { StateSettings } from "./states-types";
import { allTemplates } from "./utils/all-templates";
import { loaderOptions } from "./utils/loader-options";
import { stateColorOf } from "./utils/state-color-of";
import { changesLabel } from "./utils/studio-changes";
import { templateStatus } from "./utils/template-status";

interface StatesDemoProps {
  prefix: string;
  draft: StateSettings;
  changes: number;
  speed: string;
  dotMatrix: LensDotMatrixApi | null;
}

const isReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Estados a pantalla completa: a sample app with the real CSS and a simulated run that loops through every state with
// the draft. Palette, loader and template here change the same draft as the section, without applying it.
export const StatesDemo = ({ prefix, draft, changes, speed, dotMatrix }: StatesDemoProps) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [isReduced] = useState(isReducedMotion);
  const [isPlaying, setIsPlaying] = useState(() => !isReducedMotion());
  const [frameIndex, setFrameIndex] = useState(0);
  const frameKey = DEMO_FRAMES[frameIndex]?.key ?? "working";
  const nextFrame = () => setFrameIndex((current) => (current + 1) % DEMO_FRAMES.length);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    closeRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!isPlaying) return;
    const factor = DEMO_SPEEDS.find(([id]) => id === speed)?.[2] ?? 1;
    const timer = window.setTimeout(nextFrame, DEMO_STEP_MS * factor * (frameKey === "working" ? DEMO_TASK_STEP_FACTOR : 1));
    return () => window.clearTimeout(timer);
  }, [isPlaying, speed, frameIndex, frameKey]);

  const isCustom = draft.statePalette === "custom" || Object.keys(draft.stateColors).length > 0;
  const status = templateStatus(draft);
  const currentTemplate = status && !status.isModified ? status.template.id : "";
  const families = [...CSS_LOADER_FAMILIES, ...(dotMatrix?.families ?? [])];
  const stateStyle = Object.fromEntries(STATE_KEYS.map((key) => [`--state-${key}`, stateColorOf(draft, key)]));

  return createPortal(
    <dialog className="modal states-demo" id="states-demo" aria-label="Vista previa de Estados" ref={dialogRef} data-unify={draft.stateUnify === "off" ? "off" : "on"} style={stateStyle} onClose={() => setDemoOpen(false)}>
      <div className="sd-bar">
        <div className="sd-title">
          <h1>Vista previa de Estados</h1>
          <p>{isReduced ? "Tienes el movimiento reducido: avanza con los estados de abajo." : "Una corrida de mentira, en bucle, con tu borrador. No toca tus sesiones."}</p>
        </div>
        <button type="button" className="st-btn is-quiet" data-sd-play="" aria-pressed={isPlaying} onClick={() => setIsPlaying((current) => !current)}>
          {isPlaying ? "Pausar" : "Reproducir"}
        </button>
        <div className="island-size" role="group" aria-label="Velocidad">
          {DEMO_SPEEDS.map(([id, label]) => (
            <button key={id} type="button" data-sd-speed={id} aria-pressed={speed === id} onClick={() => setDemoSpeed(id)}>
              {label}
            </button>
          ))}
        </div>
        <label className="select sd-select">
          <span className="visually-hidden">Plantilla</span>
          <select data-sd-template="" value={currentTemplate} onChange={(event) => event.target.value && loadStudioTemplate(event.target.value, loaderOptions().map((option) => option.id))}>
            <option value="">{status ? `Basada en ${status.template.label} · modificada` : "Sin plantilla"}</option>
            {allTemplates().map((template) => (
              <option key={template.id} value={template.id}>
                {`Plantilla ${template.label}`}
              </option>
            ))}
          </select>
        </label>
        <label className="select sd-select">
          <span className="visually-hidden">Paleta</span>
          <select data-sd-palette="" value={isCustom ? "custom" : draft.statePalette} onChange={(event) => event.target.value !== "custom" && pickStudioPalette(event.target.value)}>
            {STATE_PALETTES.map((palette) => (
              <option key={palette.id} value={palette.id}>
                {`Paleta ${palette.label}`}
              </option>
            ))}
            {isCustom ? <option value="custom">Paleta personalizada</option> : null}
          </select>
        </label>
        <label className="select sd-select">
          <span className="visually-hidden">Loader</span>
          <select data-sd-loader="" value={draft.loader} onChange={(event) => setDraftValue("loader", event.target.value)}>
            {families.map((family) => {
              const options = loaderOptions().filter((option) => option.id.startsWith(family.prefix));
              return options.length ? (
                <optgroup key={family.prefix} label={family.label}>
                  {options.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.title}
                    </option>
                  ))}
                </optgroup>
              ) : null;
            })}
          </select>
        </label>
        <div className="st-draft" data-count={changes} aria-live="polite">
          <span>{changesLabel(changes)}</span>
          <button type="button" className="st-btn is-primary" data-sd-apply="" disabled={!changes} onClick={applyStudio}>
            Aplicar
          </button>
        </div>
        <button type="button" className="st-btn is-ghost" data-sd-close="" ref={closeRef} onClick={() => dialogRef.current?.close()}>
          Cerrar
        </button>
      </div>
      <div className="sd-chips" role="group" aria-label="Saltar a un estado">
        {STATE_KEYS.map((key) => (
          <button key={key} type="button" className="sd-chip" data-k={key} data-sd-jump={key} aria-pressed={key === frameKey} onClick={() => setFrameIndex(DEMO_FRAMES.findIndex((frame) => frame.key === key))}>
            <i></i>
            {STATE_INFO[key]?.label}
          </button>
        ))}
      </div>
      <div className="sd-app">
        <DemoApp frameIndex={frameIndex} prefix={prefix} draft={draft} onNext={nextFrame} />
      </div>
    </dialog>,
    document.body,
  );
};
