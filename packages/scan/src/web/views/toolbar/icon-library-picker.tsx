import { useSignal } from "@preact/signals";
import { useEffect } from "preact/hooks";
import { buildLensApiUrl } from "~web/utils/build-lens-api-url";
import {
  ICON_LIBRARY_PATH,
  type IconChoice,
  loadIconLibrary,
  saveIconChoice,
  signalIconLibrary,
} from "~web/utils/icon-library";
import { SettingStack, SettingsNotice } from "./agentation-settings";

interface IconSample {
  name: string;
  svg: string;
}

const NO_LIBRARY = "";
const SKELETON_TILES = [0, 1, 2, 3, 4, 5, 6, 7];

// SVGs from the library are sized to the preview cell and painted with the text color.
const normalizeSvg = (svg: string) =>
  svg
    .replace(/\swidth="[^"]*"/, ' width="100%"')
    .replace(/\sheight="[^"]*"/, ' height="100%"')
    .replace(/#(?:292D32|000000|000|0F172A|1C274C)\b/gi, "currentColor");

export const IconLibraryPicker = () => {
  const samples = useSignal<Array<IconSample>>([]);
  const isLoadingSamples = useSignal(false);
  const errorMessage = useSignal("");

  const loadSamples = (iconChoice: IconChoice | null) => {
    samples.value = [];
    if (!iconChoice) return;
    isLoadingSamples.value = true;
    fetch(
      buildLensApiUrl(
        `${ICON_LIBRARY_PATH}/muestra?set=${encodeURIComponent(iconChoice.set)}&estilo=${encodeURIComponent(iconChoice.estilo)}`,
      ),
    )
      .then((response) => response.json())
      .then((result: { iconos?: Array<IconSample> }) => {
        samples.value = result.iconos ?? [];
      })
      .catch(() => {
        samples.value = [];
      })
      .finally(() => {
        isLoadingSamples.value = false;
      });
  };

  useEffect(() => {
    loadIconLibrary().then((libraryState) => loadSamples(libraryState.choice));
  }, []);

  const save = (setSlug: string, styleSlug: string) => {
    errorMessage.value = "";
    saveIconChoice(setSlug, styleSlug).then(loadSamples, (error: Error) => {
      errorMessage.value = error.message;
    });
  };

  const { status, sets, choice, error } = signalIconLibrary.value;
  if (status === "idle" || status === "loading") {
    return (
      <div>
        <div className="ws-grp-t">Librería de iconos</div>
        <div className="ws-card">
          <SettingStack hint="Claude la usa en los mockups y al mejorar la interfaz">
            <div className="ws-select flex items-center">
              <span className="lens-shimmer-text">Leyendo tu librería de iconos…</span>
            </div>
            <div className="ws-icons">
              {SKELETON_TILES.map((tileIndex) => (
                <span key={tileIndex} className="ws-sk is-tile" />
              ))}
            </div>
          </SettingStack>
        </div>
      </div>
    );
  }
  if (status === "error") {
    return (
      <div>
        <SettingsNotice title="No se pudo leer la librería">
          {error}. ¿Está corriendo el playground del lens (:4330)?
        </SettingsNotice>
      </div>
    );
  }

  const selectedSet = sets.find((iconSet) => iconSet.set === choice?.set);

  return (
    <div>
      <div className="ws-grp-t" data-ws-title="Librería de iconos">
        Librería de iconos
      </div>
      <div className="ws-card">
        <SettingStack hint="Claude la usa en los mockups y al mejorar la interfaz">
          <select
            value={choice?.set ?? NO_LIBRARY}
            onChange={(event) => {
              const nextSet = sets.find((iconSet) => iconSet.set === event.currentTarget.value);
              save(nextSet?.set ?? NO_LIBRARY, nextSet?.default_style ?? "");
            }}
            className="ws-select"
          >
            <option value={NO_LIBRARY}>Sin librería fija</option>
            {sets.map((iconSet) => (
              <option key={iconSet.set} value={iconSet.set}>
                {iconSet.name} · {iconSet.icons.toLocaleString("es")}
              </option>
            ))}
          </select>
          {selectedSet && (
            <>
              <div className="ws-chips">
                {selectedSet.styles.map((styleSlug) => (
                  <button
                    key={styleSlug}
                    type="button"
                    aria-pressed={choice?.estilo === styleSlug}
                    onClick={() => save(selectedSet.set, styleSlug)}
                    className="ws-chip"
                  >
                    {styleSlug}
                  </button>
                ))}
              </div>
              <div className="ws-icons min-h-[36px]">
                {isLoadingSamples.value
                  ? SKELETON_TILES.map((tileIndex) => (
                      <span key={tileIndex} className="ws-sk is-tile" />
                    ))
                  : samples.value.map((sample) => (
                      <span
                        key={sample.name}
                        title={sample.name}
                        // biome-ignore lint/security/noDangerouslySetInnerHtml: SVG from the user's own local library
                        dangerouslySetInnerHTML={{ __html: normalizeSvg(sample.svg) }}
                      />
                    ))}
              </div>
              {selectedSet.license && <div className="ws-hint">{selectedSet.license}</div>}
            </>
          )}
          {errorMessage.value && (
            <div className="ws-hint" style={{ color: "var(--lh-red-text)" }}>
              {errorMessage.value}
            </div>
          )}
        </SettingStack>
      </div>
    </div>
  );
};
