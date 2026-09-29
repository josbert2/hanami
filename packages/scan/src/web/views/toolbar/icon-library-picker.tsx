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
import { cn } from "~web/utils/helpers";

interface IconSample {
  name: string;
  svg: string;
}

const NO_LIBRARY = "";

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
    return <div className="px-3 py-3 text-[#888] lens-shimmer-text">Leyendo tu librería de iconos…</div>;
  }
  if (status === "error") {
    return (
      <div className="px-3 py-3 text-[11px] leading-4 text-[#f87171]">
        No se pudo leer la librería ({error}). ¿Está corriendo el playground del lens (:4330)?
      </div>
    );
  }

  const selectedSet = sets.find((iconSet) => iconSet.set === choice?.set);

  return (
    <div className="flex flex-col gap-2.5 px-3 py-2.5" style={{ borderTop: "1px solid #1a1a1a" }}>
      <div>
        <div className="text-white">Librería de iconos</div>
        <div className="text-[10.5px] leading-4 text-[#666]">
          Claude la usa en los mockups y al mejorar la interfaz
        </div>
      </div>
      <select
        value={choice?.set ?? NO_LIBRARY}
        onChange={(event) => {
          const nextSet = sets.find((iconSet) => iconSet.set === event.currentTarget.value);
          save(nextSet?.set ?? NO_LIBRARY, nextSet?.default_style ?? "");
        }}
        className="box-border w-full h-8 px-2 rounded bg-[#141414] text-white outline-none"
        style={{ border: "1px solid #222" }}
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
          <div className="flex flex-wrap gap-1">
            {selectedSet.styles.map((styleSlug) => (
              <button
                key={styleSlug}
                type="button"
                aria-pressed={choice?.estilo === styleSlug}
                onClick={() => save(selectedSet.set, styleSlug)}
                className={cn(
                  "h-6 px-2 rounded transition-colors",
                  choice?.estilo === styleSlug
                    ? "bg-[#8e61e3]/20 text-[#cdb8ff]"
                    : "bg-[#141414] text-[#999] hover:text-white hover:bg-[#1e1e1e]",
                )}
                style={{
                  border: `1px solid ${choice?.estilo === styleSlug ? "rgba(142, 97, 227, 0.45)" : "#222"}`,
                }}
              >
                {styleSlug}
              </button>
            ))}
          </div>
          <div
            className="grid grid-cols-8 gap-1 p-2 rounded bg-[#101010] min-h-[40px]"
            style={{ border: "1px solid #1c1c1c" }}
          >
            {isLoadingSamples.value ? (
              <span className="col-span-8 text-[10.5px] text-[#666] lens-shimmer-text">Cargando muestra…</span>
            ) : (
              samples.value.map((sample) => (
                <span
                  key={sample.name}
                  title={sample.name}
                  className="flex items-center justify-center aspect-square p-1 rounded text-[#e4e4e7] hover:bg-[#1e1e1e]"
                  // biome-ignore lint/security/noDangerouslySetInnerHtml: SVG from the user's own local library
                  dangerouslySetInnerHTML={{ __html: normalizeSvg(sample.svg) }}
                />
              ))
            )}
          </div>
          {selectedSet.license && (
            <div className="text-[10px] leading-[14px] text-[#555]">{selectedSet.license}</div>
          )}
        </>
      )}
      {errorMessage.value && <div className="text-[11px] text-[#f87171]">{errorMessage.value}</div>}
    </div>
  );
};
