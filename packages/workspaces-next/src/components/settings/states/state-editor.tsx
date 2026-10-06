import { useRef } from "react";
import { PRO_LOADERS } from "@/components/settings/appearance/appearance-constants";
import { useNativeChange } from "@/components/settings/appearance/use-native-change";
import { ContrastNote, HexFormatWarning } from "./contrast-note";
import { CHIP_MOCHI_PX, HEX_COLOR, HEX_INPUT_LENGTH, LOADER_STATES, MOCHI_ANIMS, STATE_INFO, STATE_SWATCHES } from "./states-constants";
import { pickStudioLoader, resetStudioColor, setStudioColor, setStudioMochi, typeStudioHex } from "./states-store";
import type { StateSettings } from "./states-types";
import { registerMochiAnims } from "./state-mochis";
import { DropIcon } from "./studio-icons";
import { StudioLoader } from "./studio-loader";
import { StudioMochi } from "./studio-mochi";
import { loaderTitle } from "./utils/loader-options";
import { mochiAnimOf } from "./utils/mochi-anim-of";
import { mochiColorOf } from "./utils/mochi-color-of";

interface StateEditorProps {
  stateKey: string;
  hex: string;
  typedHex: string | undefined;
  prefix: string;
  draft: StateSettings;
}

const ANIM_IDS = MOCHI_ANIMS.map(([anim]) => anim);
const PRO_IDS = PRO_LOADERS.map((option) => option.id);

const NativeColor = ({ stateKey, hex }: { stateKey: string; hex: string }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  useNativeChange(inputRef, () => inputRef.current && setStudioColor(stateKey, inputRef.current.value));
  return <input type="color" className="st-color-input" data-st-native={stateKey} defaultValue={hex} key={hex} ref={inputRef} tabIndex={-1} aria-hidden="true" />;
};

const openPicker = (picker: HTMLInputElement | null | undefined) => {
  try {
    picker?.showPicker();
  } catch {
    picker?.click();
  }
};

// One state open in Por estado: its color (swatches, hex, the native picker), its loader and its Mochi.
export const StateEditor = ({ stateKey, hex, typedHex, prefix, draft }: StateEditorProps) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const isBad = typedHex !== undefined && !HEX_COLOR.test(typedHex);
  const hasLoader = LOADER_STATES.includes(stateKey);
  const loaderChoices = stateKey === "working" ? [...new Set([draft.loader, ...PRO_IDS])] : ["", "none", ...PRO_IDS];
  const currentLoader = stateKey === "working" ? draft.loader : (draft.stateLoaders.subagent ?? "");
  const chipPrefix = `${prefix}-x${stateKey}`;
  const hasChipStates = registerMochiAnims(chipPrefix, mochiColorOf(draft, stateKey), ANIM_IDS);
  const label = STATE_INFO[stateKey]?.label ?? stateKey;
  return (
    <div className="st-edit" data-k={stateKey} ref={boxRef}>
      <div className="st-box">
        <h4>Color</h4>
        <div className="st-sgrid">
          {STATE_SWATCHES.map((color) => (
            <button key={color} type="button" style={{ "--c": color }} data-st-color={color} aria-pressed={color === hex} aria-label={color} title={color} onClick={() => setStudioColor(stateKey, color)}></button>
          ))}
        </div>
        <div className="st-hexrow">
          <input
            className="st-hex"
            data-st-hex={stateKey}
            value={typedHex ?? hex}
            aria-invalid={isBad}
            aria-label={`Color de ${label} en hex`}
            spellCheck={false}
            autoComplete="off"
            maxLength={HEX_INPUT_LENGTH}
            onChange={(event) => typeStudioHex(stateKey, event.target.value.trim())}
          />
          <button type="button" className="st-btn is-quiet" data-st-pick={stateKey} onClick={() => openPicker(boxRef.current?.querySelector<HTMLInputElement>(`[data-st-native="${stateKey}"]`))}>
            <DropIcon />
            Otro color
          </button>
          <NativeColor stateKey={stateKey} hex={hex} />
          {draft.stateColors[stateKey] ? (
            <button type="button" className="st-btn is-ghost" data-st-reset={stateKey} onClick={() => resetStudioColor(stateKey)}>
              Volver a la paleta
            </button>
          ) : null}
        </div>
        <div data-st-hex-msg={stateKey}>{isBad ? <HexFormatWarning /> : <ContrastNote hex={hex} />}</div>
      </div>
      <div className="st-box">
        <h4>{hasLoader ? "Loader en la barra y el panel" : "Loader"}</h4>
        {hasLoader ? (
          <div className="st-chips">
            {loaderChoices.map((loaderId) => (
              <button key={loaderId || "same"} type="button" className="st-chip" data-st-sloader={loaderId} aria-pressed={loaderId === currentLoader} onClick={() => pickStudioLoader(stateKey, loaderId)}>
                {loaderId === "" ? (
                  <>
                    <StudioLoader loaderId={draft.loader} stateKey={stateKey} loaderColor={draft.loaderColor} />
                    Como Trabajando
                  </>
                ) : loaderId === "none" ? (
                  <>
                    <span className="st-tag">Ninguno</span>
                    Solo el nodo
                  </>
                ) : (
                  <>
                    <StudioLoader loaderId={loaderId} stateKey={stateKey} loaderColor={draft.loaderColor} />
                    {loaderTitle(loaderId)}
                  </>
                )}
              </button>
            ))}
          </div>
        ) : (
          <p className="settings-hint">Este estado no muestra loader: lo cuentan el nodo y Mochi.</p>
        )}
      </div>
      <div className="st-box">
        <h4>Mochi de la isla</h4>
        <div className="st-chips">
          {MOCHI_ANIMS.map(([anim, animText]) => (
            <button key={anim} type="button" className="st-chip" data-st-anim={anim} aria-pressed={anim === mochiAnimOf(draft, stateKey)} onClick={() => setStudioMochi(stateKey, { anim })}>
              <StudioMochi name={hasChipStates ? `${chipPrefix}-${anim}` : anim} sizePx={CHIP_MOCHI_PX} />
              {animText}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
