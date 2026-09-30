import { signal } from "@preact/signals";
import { REACT_SCAN_ROOT_ID } from "~web/constants";
import { isAgentationMounted } from "./agentation-bridge";

declare global {
  interface Window {
    __REACT_SCAN_MOBILE_LAB__?: boolean;
  }
}

interface LensAppCommand {
  source?: string;
  type?: string;
  buttonId?: string;
}

const LENS_APP_SOURCE = "lens-app";
const LENS_SOURCE = "react-scan-lens";
const ANNOTATE_BUTTON_ID = "react-scan-annotate";

const signalIsDrivenByLensApp = /* @__PURE__ */ signal(false);

// Inside the labs or the Lens desktop app the lens is driven from outside, so its own floating toolbar stays hidden.
export const isEmbeddedInMobileLab = () =>
  typeof window !== "undefined" && (Boolean(window.__REACT_SCAN_MOBILE_LAB__) || signalIsDrivenByLensApp.value);

// The Lens app shows the page in an iframe of another origin, so it can only reach the toolbar with messages.
export const startLensAppBridge = () => {
  if (window.parent === window) return () => {};
  const handleMessage = (event: MessageEvent<LensAppCommand>) => {
    const command = event.data;
    if (command?.source !== LENS_APP_SOURCE) return;
    if (command.type === "embed") signalIsDrivenByLensApp.value = true;
    if (command.type === "lens" && command.buttonId === ANNOTATE_BUTTON_ID && !isAgentationMounted()) {
      window.parent.postMessage(
        {
          source: LENS_SOURCE,
          type: "notice",
          text: "En esta pantalla no se puede anotar: la app no cargó Agentation aquí. Entra a una pantalla donde sí esté (en Wasin, dentro del dashboard).",
        },
        "*",
      );
      return;
    }
    if (command.type === "lens" && command.buttonId) {
      const toolbarButton = document
        .getElementById(REACT_SCAN_ROOT_ID)
        ?.shadowRoot?.getElementById(command.buttonId);
      if (toolbarButton instanceof HTMLElement) toolbarButton.click();
    }
  };
  window.addEventListener("message", handleMessage);
  window.parent.postMessage({ source: LENS_SOURCE, type: "ready" }, "*");
  return () => window.removeEventListener("message", handleMessage);
};
