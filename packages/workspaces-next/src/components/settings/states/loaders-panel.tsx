import { BASE_LOADER_COLORS } from "@/components/loaders/loader-constants";
import { BASE_LOADER_COLOR_LABELS, CSS_LOADER_FAMILIES, PRO_LOADERS } from "@/components/settings/appearance/appearance-constants";
import { setDraftValue, setStudioFamily, studioFamilyFor } from "./states-store";
import type { StateSettings } from "./states-types";
import { StudioLoader } from "./studio-loader";
import { loaderOptions } from "./utils/loader-options";

interface LoadersPanelProps {
  draft: StateSettings;
  family: string | null;
  dotMatrix: LensDotMatrixApi | null;
}

const STATE_COLOR_DOTS = ["working", "approval", "done", "error"];

export const LoadersPanel = ({ draft, family, dotMatrix }: LoadersPanelProps) => {
  const families = [...CSS_LOADER_FAMILIES, ...(dotMatrix?.families ?? [])];
  const shownFamily = studioFamilyFor(family, families.map((candidate) => candidate.prefix));
  const colors = [...BASE_LOADER_COLORS.map((color) => ({ ...color, label: BASE_LOADER_COLOR_LABELS[color.id] ?? color.id })), ...(dotMatrix?.colors ?? []).filter((color) => color.id.startsWith("grad-"))];
  const currentColor = colors.find((color) => color.id === draft.loaderColor) ?? colors[0];
  const subagentLoader = draft.stateLoaders.subagent;
  const tagsOf = (loaderId: string) => [loaderId === draft.loader ? "Trabajando" : "", subagentLoader === loaderId ? "Subagente" : ""].filter(Boolean);
  return (
    <>
      <div className="st-sec-h">
        <h3>Loaders</h3>
        <p>La animación mientras Claude trabaja: junto a «Pensando», en la barra lateral y en las pestañas.</p>
      </div>
      <div className="st-card">
        <div className="loader-families" role="tablist" aria-label="Familias de loaders">
          {families.map((candidate) => (
            <button key={candidate.prefix} type="button" role="tab" className="loader-family" data-st-family={candidate.prefix} aria-selected={candidate.prefix === shownFamily} onClick={() => setStudioFamily(candidate.prefix)}>
              {candidate.label}
              {candidate.prefix === "pro-" ? (
                <>
                  {" "}
                  <span className="st-tag">{`${PRO_LOADERS.length} nuevos`}</span>
                </>
              ) : null}
            </button>
          ))}
        </div>
        <div className="st-lgrid">
          {loaderOptions()
            .filter((option) => option.id.startsWith(shownFamily))
            .map((option) => (
              <button key={option.id} type="button" className="st-ltile" data-st-loader={option.id} aria-pressed={option.id === draft.loader} onClick={() => setDraftValue("loader", option.id)}>
                <span className="st-tags">
                  {tagsOf(option.id).map((tag) => (
                    <span key={tag} className="st-tag">
                      {tag}
                    </span>
                  ))}
                </span>
                <StudioLoader loaderId={option.id} stateKey={subagentLoader === option.id && option.id !== draft.loader ? "subagent" : "working"} loaderColor={draft.loaderColor} isLarge />
                {option.title}
              </button>
            ))}
        </div>
        <p className="settings-hint" style={{ marginTop: "10px" }}>
          Toca uno para Trabajando. El de Subagente se elige en Por estado. Los 6 de píxeles y los de la lente siguen en sus pestañas.
        </p>
      </div>
      <div className="st-card">
        <div className="st-row-set">
          <div>
            <div className="settings-label">Color del loader</div>
            <div className="settings-hint">El acento del tema, uno fijo o el del estado del lugar donde aparece.</div>
          </div>
          <div className="st-lcolors">
            {colors.map((color) =>
              color.id === "state" ? (
                <button key={color.id} type="button" className="st-lcolor is-state" data-st-lcolor="state" aria-pressed={draft.loaderColor === "state"} aria-label="Por estado" title="Por estado" onClick={() => setDraftValue("loaderColor", "state")}>
                  {STATE_COLOR_DOTS.map((key) => (
                    <i key={key} style={{ "--c": `var(--state-${key})` }}></i>
                  ))}
                </button>
              ) : (
                <button key={color.id} type="button" className="st-lcolor" data-st-lcolor={color.id} style={{ "--swatch": color.swatch }} aria-pressed={draft.loaderColor === color.id} aria-label={color.label} title={color.label} onClick={() => setDraftValue("loaderColor", color.id)}></button>
              ),
            )}
            <span className="settings-hint" style={{ margin: "0px" }}>
              {currentColor?.label}
            </span>
          </div>
        </div>
      </div>
    </>
  );
};
