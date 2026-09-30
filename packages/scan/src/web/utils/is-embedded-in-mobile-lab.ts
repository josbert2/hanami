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

export const postToLensApp = (message: Record<string, unknown>) =>
  window.parent.postMessage({ source: LENS_SOURCE, ...message }, "*");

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

// The bars in the page's corner the app's Claude line sits on: the lens's Agentation menu, the lens widget when a view
// is open, and Agentation's own toolbar (in the open shadow root of <agentation-toolbar>) when it shows.
const AGENTATION_TOOLBAR_SELECTOR = "[data-agentation-toolbar], [data-feedback-toolbar]";
const readVisibleBounds = (element: Element | null | undefined) => {
  if (!element) return null;
  const bounds = element.getBoundingClientRect();
  if (bounds.width === 0 || bounds.height === 0) return null;
  return getComputedStyle(element).visibility === "hidden" ? null : bounds;
};
const findCornerToolbarsBounds = () => {
  const lensRoot = document.getElementById(REACT_SCAN_ROOT_ID)?.shadowRoot;
  const agentationToolbars = Array.from(document.querySelectorAll("agentation-toolbar")).map((host) =>
    host.shadowRoot?.querySelector(AGENTATION_TOOLBAR_SELECTOR),
  );
  const visibleBounds = [
    lensRoot?.querySelector('[role="toolbar"][aria-label="Agentation"]'),
    lensRoot?.getElementById("react-scan-toolbar"),
    ...agentationToolbars.map((toolbar) => toolbar?.firstElementChild ?? toolbar),
  ].flatMap((element) => readVisibleBounds(element) ?? []);
  if (!visibleBounds.length) return null;
  return {
    left: Math.min(...visibleBounds.map((bounds) => bounds.left)),
    top: Math.min(...visibleBounds.map((bounds) => bounds.top)),
    right: Math.max(...visibleBounds.map((bounds) => bounds.right)),
    bottom: Math.max(...visibleBounds.map((bounds) => bounds.bottom)),
  };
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
  // The app seats its Claude bar beside the toolbars floating in this page, which change size as they open.
  let reportedToolbars = "";
  const reportCornerToolbars = () => {
    const report = JSON.stringify({
      rect: findCornerToolbarsBounds(),
      width: window.innerWidth,
      height: window.innerHeight,
    });
    if (report === reportedToolbars) return;
    reportedToolbars = report;
    window.parent.postMessage({ source: LENS_SOURCE, type: "corner-toolbars", ...JSON.parse(report) }, "*");
  };
  const reportPageState = () => {
    reportLocation();
    reportCornerToolbars();
  };
  reportPageState();
  const reportIntervalId = window.setInterval(reportPageState, LENS_PAGE_REPORT_MS);
  return () => {
    window.removeEventListener("message", handleMessage);
    window.clearInterval(reportIntervalId);
  };
};
