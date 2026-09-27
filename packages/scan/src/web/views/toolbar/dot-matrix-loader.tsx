import { signal } from "@preact/signals";
import { useLayoutEffect, useRef } from "preact/hooks";
import { readLocalStorage, saveLocalStorage } from "~web/utils/helpers";
import { DOT_MATRIX_LOADERS } from "./dot-matrix";
import type { DotMatrixColorPreset } from "./dot-matrix/dotmatrix-core";
import { DOT_MATRIX_LOADER_CSS } from "./dot-matrix/dotmatrix-loader-css";
import { DotMatrixTriangle } from "./dot-matrix-triangle";

interface DotMatrixLoaderPreference {
  loaderId: string;
  colorPreset: DotMatrixColorPreset;
}

interface DotMatrixColorOption {
  id: DotMatrixColorPreset;
  label: string;
  swatch: string;
}

interface DotMatrixLoaderProps {
  loaderId?: string;
  colorPreset?: DotMatrixColorPreset;
  size?: number;
  dotSize?: number;
  ariaLabel?: string;
  animated?: boolean;
  hoverAnimated?: boolean;
}

const LOADER_PREFERENCE_STORAGE_KEY = "react-scan-dot-matrix-loader-v1";
const LOADER_STYLE_ELEMENT_ID = "react-scan-dot-matrix-loader-css";
const THEME_DOT_COLOR = "#a78bfa";
export const DEFAULT_LOADER_ID = "dotm-triangle-13";
// Brighter than the library defaults so the tiny badge loaders stay legible on #0a0a0a.
const LOADER_OPACITY_BASE = 0.32;
const LOADER_OPACITY_MID = 0.65;
const LOADER_OPACITY_PEAK = 1;

// Solid-theme dots read `--color-dot-on`; inside react-scan that is the purple accent.
const LOADER_CSS = `:host, :root { --color-dot-on: ${THEME_DOT_COLOR}; }\n${DOT_MATRIX_LOADER_CSS}`;

export const DOT_MATRIX_COLOR_OPTIONS: Array<DotMatrixColorOption> = [
  { id: "solid-theme", label: "Tema", swatch: THEME_DOT_COLOR },
  { id: "solid-mint", label: "Menta", swatch: "#34d399" },
  { id: "grad-sunset", label: "Atardecer", swatch: "linear-gradient(135deg, #ff5f6d, #ffc371, #ffe29a)" },
  { id: "grad-ocean", label: "Océano", swatch: "linear-gradient(140deg, #00c6ff, #0072ff, #4facfe)" },
  { id: "grad-neon", label: "Neón", swatch: "linear-gradient(145deg, #b4ff39, #39ffb6, #00d4ff)" },
  { id: "grad-aurora", label: "Aurora", swatch: "linear-gradient(145deg, #ff3cac, #784ba0, #2b86c5)" },
  { id: "grad-fire", label: "Fuego", swatch: "linear-gradient(145deg, #ff512f, #dd2476, #ffb347)" },
  { id: "grad-prism", label: "Prisma", swatch: "linear-gradient(145deg, #12c2e9, #c471ed, #f64f59)" },
];

export const signalLoaderPreference = signal<DotMatrixLoaderPreference>(
  readLocalStorage<DotMatrixLoaderPreference>(LOADER_PREFERENCE_STORAGE_KEY) ?? {
    loaderId: DEFAULT_LOADER_ID,
    colorPreset: "solid-theme",
  },
);

export const setLoaderPreference = (preferenceChange: Partial<DotMatrixLoaderPreference>) => {
  signalLoaderPreference.value = { ...signalLoaderPreference.value, ...preferenceChange };
  saveLocalStorage(LOADER_PREFERENCE_STORAGE_KEY, signalLoaderPreference.value);
};

const ensureLoaderStyles = (rootNode: Node) => {
  const styleHost = rootNode instanceof ShadowRoot ? rootNode : document.head;
  if (styleHost.querySelector(`#${LOADER_STYLE_ELEMENT_ID}`)) return;
  const styleElement = document.createElement("style");
  styleElement.id = LOADER_STYLE_ELEMENT_ID;
  styleElement.textContent = LOADER_CSS;
  styleHost.appendChild(styleElement);
};

export const DotMatrixLoader = ({
  loaderId = signalLoaderPreference.value.loaderId,
  colorPreset = signalLoaderPreference.value.colorPreset,
  size = 18,
  dotSize = 3,
  ariaLabel = "Trabajando",
  animated = true,
  hoverAnimated = false,
}: DotMatrixLoaderProps) => {
  const refHost = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    if (refHost.current) ensureLoaderStyles(refHost.current.getRootNode());
  }, []);

  const loaderOption = DOT_MATRIX_LOADERS.find((option) => option.id === loaderId);

  return (
    <span
      ref={refHost}
      className="inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      {loaderOption ? (
        <loaderOption.Component
          size={size}
          dotSize={dotSize}
          colorPreset={colorPreset}
          ariaLabel={ariaLabel}
          animated={animated}
          hoverAnimated={hoverAnimated}
          opacityBase={LOADER_OPACITY_BASE}
          opacityMid={LOADER_OPACITY_MID}
          opacityPeak={LOADER_OPACITY_PEAK}
        />
      ) : (
        <DotMatrixTriangle />
      )}
    </span>
  );
};
