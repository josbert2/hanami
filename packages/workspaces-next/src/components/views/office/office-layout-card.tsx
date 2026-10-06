import { useEffect, useRef } from "react";
import type { OfficeMapEngine } from "./map/office-map-engine";
import { MAP_THEMES, OFFICE_LAYOUTS } from "./map/map-themes";
import type { LayoutStep } from "./office-types";

interface OfficeLayoutCardProps {
  engine: OfficeMapEngine | null;
  isOpen: boolean;
  step: LayoutStep;
  shots: Record<string, HTMLCanvasElement> | null;
  onStep: (step: LayoutStep) => void;
  onClose: () => void;
  onChange: () => void;
}

interface LayoutChoice {
  id: string;
  label: string;
  hint: string;
  isChecked: boolean;
}

// A copy of a picture of the office (a theme's snapshot, or the map as it is now on the layout step).
const ShotCanvas = ({ source }: { source: HTMLCanvasElement | null | undefined }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !source) return;
    canvas.width = source.width;
    canvas.height = source.height;
    canvas.getContext("2d")?.drawImage(source, 0, 0);
  });
  return source ? <canvas ref={canvasRef}></canvas> : null;
};

// "Elige el diseño de tu oficina": two steps like Gather's onboarding, the theme (with the offices as pictures on the
// right) and then the layout. It opens the first time, then from the "Diseño" button in the header.
export const OfficeLayoutCard = ({
  engine,
  isOpen,
  step,
  shots,
  onStep,
  onClose,
  onChange,
}: OfficeLayoutCardProps) => {
  const isTheme = step === "theme";
  const theme = engine?.theme() ?? "";
  const layout = engine?.layout() ?? "";
  const choices: LayoutChoice[] = isTheme
    ? Object.entries(MAP_THEMES).map(([id, mapTheme]) => ({
        id,
        label: mapTheme.label,
        hint: "",
        isChecked: id === theme,
      }))
    : OFFICE_LAYOUTS.map((option) => ({ ...option, isChecked: option.id === layout }));

  const choose = (id: string) => {
    if (!engine) return;
    if (isTheme) engine.setTheme(id);
    else engine.setLayout(id);
    onChange();
  };
  const finish = () => {
    if (engine && !engine.hasChosenLayout()) engine.setLayout(engine.layout());
    onClose();
  };

  return (
    <div
      className="office-layout-card"
      hidden={!isOpen}
      onClick={(event) => {
        if (event.target === event.currentTarget) finish();
      }}
    >
      <div
        className="office-onboard"
        role="dialog"
        aria-label={isTheme ? "Tema de la oficina" : "Diseño de la oficina"}
      >
        <div className="office-onboard-side">
          <span className="office-onboard-step">Paso {isTheme ? 1 : 2} de 2</span>
          <h2>{isTheme ? "Elige el tema de tu oficina" : "Elige el diseño de tu oficina"}</h2>
          <p>
            {isTheme
              ? "Puedes cambiarlo cuando quieras desde «Diseño»."
              : "Elige el diseño de espacio de trabajo que mejor se adapte a tus workspaces. Puedes cambiarlo cuando quieras desde «Diseño»."}
          </p>
          <div className="office-layout-options" role="radiogroup">
            {choices.map((choice) => (
              <button
                key={choice.id}
                type="button"
                role="radio"
                aria-checked={choice.isChecked}
                data-office-map-theme={isTheme ? choice.id : undefined}
                data-office-layout={isTheme ? undefined : choice.id}
                onClick={() => choose(choice.id)}
              >
                <span className="office-layout-check" aria-hidden="true">
                  <svg viewBox="0 0 24 24">
                    <circle cx="12" cy="12" r="9"></circle>
                    <path d="m8.5 12.5 2.5 2.5 4.5-5"></path>
                  </svg>
                </span>
                <b>{choice.label}</b>
                {choice.hint ? <small>{choice.hint}</small> : null}
              </button>
            ))}
          </div>
          <div className="office-onboard-actions">
            {isTheme ? null : (
              <button
                type="button"
                className="office-onboard-back"
                data-office-step="theme"
                onClick={() => onStep("theme")}
              >
                Atrás
              </button>
            )}
            {isTheme ? (
              <button
                type="button"
                className="office-layout-done"
                data-office-step="layout"
                onClick={() => onStep("layout")}
              >
                Continuar
              </button>
            ) : (
              <button
                type="button"
                className="office-layout-done"
                data-office-layout-done=""
                onClick={finish}
              >
                Listo
              </button>
            )}
          </div>
        </div>
        <div className="office-onboard-preview" aria-hidden="true">
          {isTheme ? (
            Object.keys(MAP_THEMES).map((id, index) => (
              <figure
                key={id}
                className={`office-shot is-${index}${id === theme ? " is-on" : ""}`}
                data-shot={id}
              >
                <ShotCanvas source={shots?.[id]} />
                <figcaption>{MAP_THEMES[id]?.label}</figcaption>
              </figure>
            ))
          ) : (
            <figure className="office-shot is-single" data-shot="live">
              <ShotCanvas source={engine?.sceneCanvas()} />
            </figure>
          )}
        </div>
      </div>
    </div>
  );
};
