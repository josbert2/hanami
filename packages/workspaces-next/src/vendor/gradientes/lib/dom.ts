// @ts-nocheck
// Raíz donde viven los elementos de la app: el documento, o un Shadow DOM si va incrustada.
let root: Document | ShadowRoot = document;
let themeTarget: HTMLElement = document.documentElement;

export const setDomRoot = (r: Document | ShadowRoot, theme: HTMLElement) => {
  root = r;
  themeTarget = theme;
};
export const query = <T extends Element = Element>(selector: string) => root.querySelector<T>(selector);
export const themeElement = () => themeTarget;

/**
 * Desplazamiento del contenedor: incrustada, la app usa `contain: paint` y sus elementos fijos
 * se posicionan respecto del host, no de la ventana.
 */
export function fixedOrigin() {
  if (root === document) return { left: 0, top: 0 };
  const r = themeTarget.getBoundingClientRect();
  return { left: r.left, top: r.top };
}
