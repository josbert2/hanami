import { signal } from "@preact/signals";
import { LENS_PAGE_REPORT_MS, REACT_SCAN_ROOT_ID } from "~web/constants";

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

const signalIsDrivenByLensApp = /* @__PURE__ */ signal(false);

// Inside the labs or the Lens desktop app the lens is driven from outside, so its own floating toolbar stays hidden.
export const isEmbeddedInMobileLab = () =>
  typeof window !== "undefined" && (Boolean(window.__REACT_SCAN_MOBILE_LAB__) || signalIsDrivenByLensApp.value);

const CONSOLE_LEVELS = ["log", "info", "warn", "error", "debug"] as const;
const CONSOLE_TEXT_MAX_CHARS = 2000;
let isConsoleRelayStarted = false;

const describeConsoleValue = (value: unknown) => {
  if (typeof value === "string") return value;
  if (value instanceof Error) return value.stack ?? value.message;
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
};

const relayConsole = (level: string, values: Array<unknown>) => {
  window.parent.postMessage(
    {
      source: LENS_SOURCE,
      type: "console",
      level,
      text: values.map(describeConsoleValue).join(" ").slice(0, CONSOLE_TEXT_MAX_CHARS),
      at: Date.now(),
    },
    "*",
  );
};

// The app cannot read the console of a page from another origin, so the lens forwards it from inside.
const startConsoleRelay = () => {
  if (isConsoleRelayStarted) return;
  isConsoleRelayStarted = true;
  for (const level of CONSOLE_LEVELS) {
    const original = console[level].bind(console);
    console[level] = (...values: Array<unknown>) => {
      original(...values);
      relayConsole(level, values);
    };
  }
  window.addEventListener("error", (event) => {
    relayConsole("error", [event.error ?? event.message]);
  });
  window.addEventListener("unhandledrejection", (event) => {
    relayConsole("error", ["Promesa sin manejar:", event.reason]);
  });
};

// Agentation draws its toolbar inside the open shadow root of <agentation-toolbar>; older builds used the light DOM.
const AGENTATION_TOOLBAR_SELECTOR = "[data-agentation-toolbar], [data-feedback-toolbar]";
const findAgentationToolbarBounds = () => {
  const searchRoots: Array<Document | ShadowRoot> = [document];
  for (const host of document.querySelectorAll("agentation-toolbar")) {
    if (host.shadowRoot) searchRoots.push(host.shadowRoot);
  }
  for (const searchRoot of searchRoots) {
    const toolbar = searchRoot.querySelector(AGENTATION_TOOLBAR_SELECTOR);
    for (const candidate of [toolbar?.firstElementChild, toolbar]) {
      const bounds = candidate?.getBoundingClientRect();
      if (bounds && bounds.width > 0 && bounds.height > 0) return bounds;
    }
  }
  return null;
};

// The Lens app shows the page in an iframe of another origin, so it can only reach the toolbar with messages.
export const startLensAppBridge = () => {
  if (window.parent === window) return () => {};
  const handleMessage = (event: MessageEvent<LensAppCommand>) => {
    const command = event.data;
    if (command?.source !== LENS_APP_SOURCE) return;
    if (command.type === "embed") {
      signalIsDrivenByLensApp.value = true;
      startConsoleRelay();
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
  // Client-side routing changes the URL without any event the parent can see, so it is reported on change.
  let reportedHref = "";
  const reportLocation = () => {
    if (window.location.href === reportedHref) return;
    reportedHref = window.location.href;
    window.parent.postMessage({ source: LENS_SOURCE, type: "location", href: reportedHref }, "*");
  };
  // The app seats its Claude bar next to Agentation's toolbar, which lives in this page and changes width as it opens.
  let reportedToolbar = "";
  const reportAgentationToolbar = () => {
    const bounds = findAgentationToolbarBounds();
    const rect =
      bounds && bounds.width > 0
        ? { left: bounds.left, top: bounds.top, right: bounds.right, bottom: bounds.bottom }
        : null;
    const report = JSON.stringify({ rect, width: window.innerWidth, height: window.innerHeight });
    if (report === reportedToolbar) return;
    reportedToolbar = report;
    window.parent.postMessage({ source: LENS_SOURCE, type: "agentation-toolbar", ...JSON.parse(report) }, "*");
  };
  const reportPageState = () => {
    reportLocation();
    reportAgentationToolbar();
  };
  reportPageState();
  const reportIntervalId = window.setInterval(reportPageState, LENS_PAGE_REPORT_MS);
  return () => {
    window.removeEventListener("message", handleMessage);
    window.clearInterval(reportIntervalId);
  };
};
