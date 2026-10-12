// @ts-nocheck
// Punto de montaje para incrustar el estudio en otra app (p. ej. Lens Workspaces):
// todo vive en un Shadow DOM, así sus estilos no se mezclan con los del anfitrión.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { setDomRoot } from './lib/dom';
import baseCss from './index.css?inline';
import lightCss from './theme-light.css?inline';

const FONTS_HREF =
  'https://fonts.googleapis.com/css2?family=Archivo+Black&family=Bebas+Neue&family=Bodoni+Moda:ital,wght@0,400;0,700;1,400&family=Bricolage+Grotesque:wght@400;700&family=Caveat:wght@400;700&family=Quicksand:wght@400;700&family=DM+Serif+Display:ital@0;1&family=Fraunces:ital,wght@0,400;0,700;1,400;1,700&family=Inter:opsz,wght@14..32,400..900&family=Instrument+Serif:ital@0;1&family=JetBrains+Mono:ital,wght@0,400;0,700;1,400&family=Playfair+Display:ital,wght@0,400;0,700;1,400;1,700&family=Space+Grotesk:wght@400;700&display=swap';

/** Adapta el CSS de página al Shadow DOM: :root, html y body pasan a ser el host. */
function scopeCss(css: string) {
  return css
    .replace(/:root\[data-theme="light"\]/g, ':host([data-theme="light"])')
    .replace(/html\[data-theme="light"\]/g, ':host([data-theme="light"])')
    .replace(/\[data-theme="light"\] body/g, ':host([data-theme="light"])')
    .replace(/\[data-theme="light"\] /g, ':host([data-theme="light"]) ')
    .replace(/:root\b/g, ':host')
    .replace(/(^|[\s,}])html(?=\s*[{,])/g, '$1:host')
    .replace(/(^|[\s,}])body(?=\s*[{,])/g, '$1:host')
    // Los cortes responsivos miran el ancho del contenedor (el panel del anfitrión), no el de la ventana.
    .replace(/@media\s*\((max|min)-width/g, '@container gradientes ($1-width');
}

const HOST_CSS = `:host { display: block; position: relative; height: 100%; overflow: auto; contain: paint; isolation: isolate; container: gradientes / inline-size; }`;

/** Monta el estudio dentro de `host`. Devuelve la función para desmontarlo. */
export function mountGradientes(host: HTMLElement): () => void {
  if (!document.querySelector(`link[href="${FONTS_HREF}"]`)) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = FONTS_HREF;
    document.head.appendChild(link);
  }
  const shadow = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = `${HOST_CSS}\n${scopeCss(baseCss)}\n${scopeCss(lightCss)}`;
  const mount = document.createElement('div');
  shadow.replaceChildren(style, mount);
  setDomRoot(shadow, host);
  const root = createRoot(mount);
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  return () => {
    root.unmount();
    setDomRoot(document, document.documentElement);
  };
}
