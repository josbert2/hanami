// Importar este módulo ANTES que react-dom: el hook de DevTools tiene que
// existir cuando React arranca, si no, no hay commits que escuchar.
import { mountOverlay } from "./overlay";
import { installTracker } from "./tracker";

installTracker();

if (typeof window !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountOverlay, { once: true });
  } else {
    mountOverlay();
  }
}
