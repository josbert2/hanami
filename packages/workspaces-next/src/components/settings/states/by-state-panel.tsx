import { Fragment } from "react";
import { LOADER_STATES, MIN_CONTRAST, ROW_MOCHI_PX, STATE_GROUND, STATE_INFO, STATE_KEYS } from "./states-constants";
import { toggleStudioRow } from "./states-store";
import type { StateSettings } from "./states-types";
import { SampleRow } from "./sample-row";
import { StateEditor } from "./state-editor";
import { ChevronIcon, WarnIcon } from "./studio-icons";
import { StudioLoader } from "./studio-loader";
import { StudioMochi } from "./studio-mochi";
import { animLabel } from "./utils/anim-label";
import { contrastRatio } from "./utils/contrast-ratio";
import { draftColors } from "./utils/draft-colors";
import { formatRatio } from "./utils/format-ratio";
import { loaderTitle } from "./utils/loader-options";
import { mochiAnimOf } from "./utils/mochi-anim-of";
import { studioLoaderOf } from "./utils/studio-loader-of";

interface ByStatePanelProps {
  prefix: string;
  draft: StateSettings;
  openKey: string | null;
  hexDraft: Record<string, string>;
  isUnified: boolean;
}

const TABLE_HEADINGS = ["Estado", "Color", "Loader", "Mochi", "Así se ve", ""];

export const ByStatePanel = ({ prefix, draft, openKey, hexDraft, isUnified }: ByStatePanelProps) => {
  const colors = draftColors(draft);
  return (
    <>
      <div className="st-sec-h">
        <h3>Por estado</h3>
        <p>{`Cada estado con su color, loader y Mochi. ${isUnified ? "Con colores unificados, el color de la fila se usa en la barra lateral, la isla, Mochi y el mensaje fijado." : "Sin unificar, el color se usa en la barra lateral."}`}</p>
      </div>
      <div className="st-table">
        <div className="st-tr is-head" aria-hidden="true">
          {TABLE_HEADINGS.map((heading, index) => (
            <span key={index}>{heading}</span>
          ))}
        </div>
        {STATE_KEYS.map((key) => {
          const hex = colors[key] ?? "";
          const ratio = contrastRatio(hex, STATE_GROUND);
          const isOpen = openKey === key;
          const info = STATE_INFO[key];
          return (
            <Fragment key={key}>
              <button type="button" className="st-tr" data-k={key} data-st-row={key} aria-expanded={isOpen} onClick={() => toggleStudioRow(key)}>
                <span className="st-name">
                  <b>{info?.label}</b>
                  <small>{info?.hint}</small>
                </span>
                <span>
                  <span className="st-cell">
                    <span className="st-swatch"></span>
                    <span className="mono">{hex}</span>
                  </span>
                  {ratio < MIN_CONTRAST ? (
                    <span className="st-warn">
                      <WarnIcon />
                      {`Casi no se ve · ${formatRatio(ratio)}`}
                    </span>
                  ) : null}
                </span>
                <span className="st-cell">
                  {LOADER_STATES.includes(key) ? (
                    <>
                      <StudioLoader loaderId={studioLoaderOf(draft, key)} stateKey={key} loaderColor={draft.loaderColor} />
                      {loaderTitle(studioLoaderOf(draft, key))}
                    </>
                  ) : (
                    <span className="st-tag">{key === "unread" ? "Halo" : "Ninguno"}</span>
                  )}
                </span>
                <span className="st-cell">
                  <StudioMochi name={`${prefix}-${key}`} sizePx={ROW_MOCHI_PX} />
                  {animLabel(mochiAnimOf(draft, key))}
                </span>
                <span className="st-cell">
                  <SampleRow stateKey={key} />
                </span>
                <span className="st-chev">
                  <ChevronIcon />
                </span>
              </button>
              {isOpen ? <StateEditor stateKey={key} hex={hex} typedHex={hexDraft[key]} prefix={prefix} draft={draft} /> : null}
            </Fragment>
          );
        })}
      </div>
    </>
  );
};
