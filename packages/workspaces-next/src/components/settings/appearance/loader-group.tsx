import { useEffect, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { isCssLoader } from "@/components/loaders";
import { loaderColorOf } from "@/components/loaders/loader-appearance";
import { BASE_LOADER_COLORS } from "@/components/loaders/loader-constants";
import { loadDotMatrix } from "@/components/loaders/load-dot-matrix";
import { BASE_LOADER_COLOR_LABELS, CSS_LOADER_FAMILIES, LOADER_CELL_COUNT, LOADER_PICK_DOT_SIZE_PX, LOADER_PICK_SIZE_PX, PIXEL_LOADERS, PRO_LOADERS } from "./appearance-constants";
import type { AppearanceGroupProps } from "./appearance-group-props";
import { appearanceText, useAppearanceStore } from "./appearance-store";
import { SettingsRowText } from "./settings-row-text";

const CELLS = Array.from({ length: LOADER_CELL_COUNT }, (_, index) => index);

const DotMatrixPick = ({ loaderId, colorId }: { loaderId: string; colorId: string }) => {
  const hostRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    const api = window.LensDotMatrix;
    if (!host || !api) return;
    const color = loaderColorOf(colorId);
    api.mount(host, loaderId, { size: LOADER_PICK_SIZE_PX, dotSize: LOADER_PICK_DOT_SIZE_PX, ...(color.solid ? { color: color.solid } : { colorPreset: color.id }) });
    return () => api.unmount(host);
  }, [loaderId, colorId]);

  return <span className="loader-pick-dmx" data-dmx-host={loaderId} ref={hostRef}></span>;
};

// Every dot-matrix loader of the lens (vendor/dot-matrix.js) plus the original CSS pixels, by family.
export const LoaderGroup = ({ isSectionShown }: AppearanceGroupProps) => {
  const { loader, loaderColor, setAppearance } = useAppearanceStore(
    useShallow((state) => ({ loader: appearanceText(state.values, "loader"), loaderColor: appearanceText(state.values, "loaderColor"), setAppearance: state.setAppearance })),
  );
  const [dotMatrix, setDotMatrix] = useState(() => window.LensDotMatrix ?? null);
  const [shownFamily, setShownFamily] = useState<string | null>(null);

  useEffect(() => {
    if (dotMatrix) return;
    let isCancelled = false;
    void loadDotMatrix().then((api) => !isCancelled && setDotMatrix(api));
    return () => {
      isCancelled = true;
    };
  }, [dotMatrix]);

  const families = [...CSS_LOADER_FAMILIES, ...(dotMatrix?.families ?? [])];
  const family = shownFamily ?? (families.find((candidate) => loader.startsWith(candidate.prefix)) ?? CSS_LOADER_FAMILIES[0])?.prefix ?? "";
  const options = [...PIXEL_LOADERS, ...PRO_LOADERS, ...(dotMatrix?.loaders ?? [])].filter((option) => option.id.startsWith(family));
  const colors = [...BASE_LOADER_COLORS.map((color) => ({ ...color, label: BASE_LOADER_COLOR_LABELS[color.id] ?? color.id })), ...(dotMatrix?.colors ?? []).filter((color) => color.id.startsWith("grad-"))];
  const swatch = loaderColorOf(loaderColor).swatch;

  return (
    <section className="settings-group" data-settings-section="appearance" hidden={!isSectionShown("appearance")}>
      <h2>Loader</h2>
      <div className="settings-card">
        <div className="settings-row is-stacked">
          <SettingsRowText label="Animación mientras Claude trabaja" hint={'La que sale junto a "Pensando", en el panel y en las tarjetas de trabajo.'} />
          <div className="loader-families" id="loader-families" role="tablist" aria-label="Familias de loaders">
            {families.map((candidate) => (
              <button key={candidate.prefix} type="button" role="tab" className="loader-family" data-loader-family={candidate.prefix} aria-selected={candidate.prefix === family} onClick={() => setShownFamily(candidate.prefix)}>
                {candidate.label}
              </button>
            ))}
          </div>
          <div className="loader-picks" id="loader-picks">
            {options.map((option) => (
              <button key={option.id} type="button" className={option.id === loader ? "loader-pick is-on" : "loader-pick"} data-loader-pick={option.id} title={option.title} onClick={() => setAppearance({ loader: option.id })}>
                {isCssLoader(option.id) ? (
                  <span className="pixels" data-pattern={option.id} style={{ "--loader-swatch": swatch }}>
                    {CELLS.map((cell) => (
                      <i key={cell}></i>
                    ))}
                  </span>
                ) : (
                  <DotMatrixPick loaderId={option.id} colorId={loaderColor} />
                )}
                <span className="loader-pick-name">{option.title}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="settings-row">
          <SettingsRowText label="Color del loader" hint="Del acento del tema o uno fijo." />
          <div className="loader-colors" id="loader-colors">
            {colors.map((color) => (
              <button
                key={color.id}
                type="button"
                className={color.id === loaderColor ? "loader-color is-on" : "loader-color"}
                data-loader-color={color.id}
                style={{ "--swatch": color.swatch }}
                aria-label={color.label}
                title={color.label}
                onClick={() => setAppearance({ loaderColor: color.id })}
              ></button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
