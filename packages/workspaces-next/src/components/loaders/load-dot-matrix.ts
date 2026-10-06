import { DOT_MATRIX_SCRIPT_SRC } from "./loader-constants";

let pending: Promise<LensDotMatrixApi | null> | null = null;

// The new index.html doesn't ship the dot-matrix bundle; it's loaded the first time a loader needs it.
export const loadDotMatrix = () => {
  if (window.LensDotMatrix) return Promise.resolve(window.LensDotMatrix);
  pending ??= new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = DOT_MATRIX_SCRIPT_SRC;
    script.onload = () => resolve(window.LensDotMatrix ?? null);
    script.onerror = () => {
      pending = null;
      resolve(null);
    };
    document.head.append(script);
  });
  return pending;
};
