// The lens's dot-matrix loaders (packages/scan), bundled for the vanilla Workspaces UI as window.LensDotMatrix.
import { h, render } from "preact";
import { DOT_MATRIX_LOADERS } from "../../scan/src/web/views/toolbar/dot-matrix/index.ts";
import { DOT_MATRIX_LOADER_CSS } from "../../scan/src/web/views/toolbar/dot-matrix/dotmatrix-loader-css.ts";

const FAMILIES = [
  { prefix: "dotm-square-", label: "Cuadrado" },
  { prefix: "dotm-circular-", label: "Circular" },
  { prefix: "dotm-triangle-", label: "Triángulo" },
  { prefix: "dotm-hex-", label: "Hex" },
  { prefix: "dotm-3x3-", label: "3×3" },
];

const COLORS = [
  { id: "solid-theme", label: "Acento", swatch: "var(--accent, #a78bfa)" },
  { id: "solid-mint", label: "Menta", swatch: "#34d399" },
  { id: "grad-sunset", label: "Atardecer", swatch: "linear-gradient(135deg, #ff5f6d, #ffc371, #ffe29a)" },
  { id: "grad-ocean", label: "Océano", swatch: "linear-gradient(140deg, #00c6ff, #0072ff, #4facfe)" },
  { id: "grad-neon", label: "Neón", swatch: "linear-gradient(145deg, #b4ff39, #39ffb6, #00d4ff)" },
  { id: "grad-aurora", label: "Aurora", swatch: "linear-gradient(145deg, #ff3cac, #784ba0, #2b86c5)" },
  { id: "grad-fire", label: "Fuego", swatch: "linear-gradient(145deg, #ff512f, #dd2476, #ffb347)" },
  { id: "grad-prism", label: "Prisma", swatch: "linear-gradient(145deg, #12c2e9, #c471ed, #f64f59)" },
];

let hasStyles = false;
const ensureStyles = () => {
  if (hasStyles) return;
  hasStyles = true;
  const style = document.createElement("style");
  // "Acento" dots follow the Workspaces theme accent.
  style.textContent = `:root { --color-dot-on: var(--accent, #a78bfa); }\n${DOT_MATRIX_LOADER_CSS}`;
  document.head.appendChild(style);
};

const mount = (element, loaderId, options = {}) => {
  ensureStyles();
  const loader = DOT_MATRIX_LOADERS.find((option) => option.id === loaderId) ?? DOT_MATRIX_LOADERS[0];
  render(
    h(loader.Component, {
      size: options.size ?? 18,
      dotSize: options.dotSize ?? 3,
      colorPreset: options.colorPreset ?? "solid-theme",
      animated: options.animated ?? true,
      ariaLabel: options.ariaLabel ?? "Trabajando",
      opacityBase: 0.32,
      opacityMid: 0.65,
      opacityPeak: 1,
    }),
    element,
  );
};

window.LensDotMatrix = {
  loaders: DOT_MATRIX_LOADERS.map(({ id, title }) => ({ id, title })),
  families: FAMILIES,
  colors: COLORS,
  mount,
  unmount: (element) => render(null, element),
};
