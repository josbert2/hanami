import {
  AGENTATION_DETAIL_LEVEL_KEY,
  AGENTATION_PALETTE_BOTTOM_PX,
  AGENTATION_PORTAL_SELECTOR,
} from "~web/constants";
import { AGENTATION_TRANSLATIONS } from "./agentation-translations";
import { readLocalStorage, saveLocalStorage } from "./helpers";

export interface AgentationControlState {
  isAvailable: boolean;
  isActive: boolean;
  isDisabled: boolean;
  matchedLabel: string | null;
}

const HIDE_TOOLBAR_STYLE_ID = "react-scan-agentation-bridge";
const START_FEEDBACK_LABEL = "Start feedback mode";
const EXIT_FEEDBACK_LABEL = "Exit";

// `visibility` (unlike opacity) can be re-enabled on a descendant: the toolbar stays hidden but the
// layout-mode palette, which only exists while that mode is on, remains usable.
const HIDE_TOOLBAR_CSS = `[data-agentation-toolbar],
[data-agentation-toolbar] * {
  visibility: hidden !important;
  pointer-events: none !important;
}
[data-agentation-toolbar] [data-agentation-palette],
[data-agentation-toolbar] [data-agentation-palette] * {
  visibility: visible !important;
  pointer-events: auto !important;
}
[data-agentation-toolbar] [data-agentation-palette] {
  position: fixed !important;
  top: auto !important;
  left: auto !important;
  right: 16px !important;
  bottom: ${AGENTATION_PALETTE_BOTTOM_PX}px !important;
}`;const getAgentationRoot = (): ShadowRoot | null => {
  const portal = document.querySelector(AGENTATION_PORTAL_SELECTOR);
  if (!portal) return null;
  const shadowHost = [portal, ...Array.from(portal.querySelectorAll("*"))].find((element) =>
    Boolean(element.shadowRoot),
  );
  return shadowHost?.shadowRoot ?? null;
};

const findControl = (labels: Array<string>) => {
  const agentationRoot = getAgentationRoot();
  if (!agentationRoot) return null;
  for (const label of labels) {
    const control = agentationRoot.querySelector(`button[aria-label="${label}"]`);
    if (control instanceof HTMLButtonElement) return control;
  }
  return null;
};

export const isAgentationMounted = () =>
  Boolean(document.querySelector(AGENTATION_PORTAL_SELECTOR));

export const readAgentationControl = (labels: Array<string>): AgentationControlState => {
  const control = findControl(labels);
  if (!control)
    return { isAvailable: false, isActive: false, isDisabled: true, matchedLabel: null };
  return {
    isAvailable: true,
    isActive:
      control.getAttribute("aria-pressed") === "true" ||
      control.getAttribute("data-active") === "true" ||
      control.getAttribute("aria-expanded") === "true",
    isDisabled: control.hasAttribute("disabled"),
    matchedLabel: control.getAttribute("aria-label"),
  };
};

export const clickAgentationControl = (labels: Array<string>) => {
  findControl(labels)?.click();
};

export const isAgentationFeedbackActive = () => Boolean(findControl([EXIT_FEEDBACK_LABEL]));

export const setAgentationFeedbackActive = (shouldBeActive: boolean) => {
  if (isAgentationFeedbackActive() === shouldBeActive) return;
  clickAgentationControl([shouldBeActive ? START_FEEDBACK_LABEL : EXIT_FEEDBACK_LABEL]);
};

export const hideAgentationToolbar = () => {
  const agentationRoot = getAgentationRoot();
  if (!agentationRoot) return;
  const existingStyle = agentationRoot.getElementById(HIDE_TOOLBAR_STYLE_ID);
  if (existingStyle) {
    if (existingStyle.textContent !== HIDE_TOOLBAR_CSS) existingStyle.textContent = HIDE_TOOLBAR_CSS;
    return;
  }
  const hideStyle = document.createElement("style");
  hideStyle.id = HIDE_TOOLBAR_STYLE_ID;
  hideStyle.textContent = HIDE_TOOLBAR_CSS;
  agentationRoot.appendChild(hideStyle);
};

export const isAgentationShortcut = (event: KeyboardEvent) =>
  (event.metaKey || event.ctrlKey) && event.shiftKey && (event.key === "f" || event.key === "F");

const translatedRoots = new WeakSet<ShadowRoot>();

const translateTextNode = (textNode: Node) => {
  const originalText = textNode.nodeValue ?? "";
  const translation = AGENTATION_TRANSLATIONS[originalText.trim()];
  if (translation) textNode.nodeValue = originalText.replace(originalText.trim(), translation);
};

const translateSubtree = (container: Node) => {
  if (container.nodeType === Node.TEXT_NODE) {
    translateTextNode(container);
    return;
  }
  if (!(container instanceof Element || container instanceof ShadowRoot)) return;
  const textWalker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  for (let textNode = textWalker.nextNode(); textNode; textNode = textWalker.nextNode()) {
    translateTextNode(textNode);
  }
  for (const fieldWithPlaceholder of Array.from(container.querySelectorAll("[placeholder]"))) {
    const placeholder = fieldWithPlaceholder.getAttribute("placeholder") ?? "";
    const translation = AGENTATION_TRANSLATIONS[placeholder];
    if (translation) fieldWithPlaceholder.setAttribute("placeholder", translation);
  }
};

// Agentation ships English-only copy; translate what the user reads, never aria-labels (the menu bridge keys on them).
export const translateAgentationToSpanish = () => {
  const agentationRoot = getAgentationRoot();
  if (!agentationRoot || translatedRoots.has(agentationRoot)) return;
  translatedRoots.add(agentationRoot);
  translateSubtree(agentationRoot);
  new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type === "characterData") translateTextNode(mutation.target);
      else if (mutation.type === "attributes")
        translateSubtree(mutation.target.parentNode ?? mutation.target);
      else mutation.addedNodes.forEach(translateSubtree);
    }
  }).observe(agentationRoot, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["placeholder"],
  });
};

export type AgentationDetailLevel = "Compact" | "Standard" | "Detailed" | "Forensic" | "Mega";

interface DetailLevelOption {
  id: AgentationDetailLevel;
  label: string;
}

export const DETAIL_LEVEL_OPTIONS: Array<DetailLevelOption> = [
  { id: "Compact", label: "Compacto" },
  { id: "Standard", label: "Estándar" },
  { id: "Detailed", label: "Detallado" },
  { id: "Forensic", label: "Forense" },
  { id: "Mega", label: "Mega ✦" },
];

const AGENTATION_OUTPUT_LEVELS = ["Compact", "Standard", "Detailed", "Forensic"];
const MAX_OUTPUT_CYCLE_CLICKS = AGENTATION_OUTPUT_LEVELS.length;

const toEnglishLevel = (text: string) =>
  AGENTATION_OUTPUT_LEVELS.find(
    (level) => level === text || AGENTATION_TRANSLATIONS[level] === text,
  ) ?? null;

const findOutputDetailButton = () => {
  const settingsPanel = getAgentationRoot()?.querySelector("[data-agentation-settings-panel]");
  if (!settingsPanel) return null;
  return (
    Array.from(settingsPanel.querySelectorAll("button")).find((button) =>
      Boolean(toEnglishLevel((button.textContent ?? "").trim())),
    ) ?? null
  );
};

// The output-detail control is a single cycle button that updates asynchronously, so advance one step per frame.
const setAgentationOutputLevel = (level: string, remainingClicks = MAX_OUTPUT_CYCLE_CLICKS) => {
  const outputButton = findOutputDetailButton();
  if (!outputButton || remainingClicks === 0) return;
  if (toEnglishLevel((outputButton.textContent ?? "").trim()) === level) return;
  outputButton.click();
  requestAnimationFrame(() =>
    requestAnimationFrame(() => setAgentationOutputLevel(level, remainingClicks - 1)),
  );
};

export const readDetailLevel = (): AgentationDetailLevel =>
  readLocalStorage<AgentationDetailLevel>(AGENTATION_DETAIL_LEVEL_KEY) ?? "Standard";

export const setDetailLevel = (detailLevel: AgentationDetailLevel) => {
  saveLocalStorage(AGENTATION_DETAIL_LEVEL_KEY, detailLevel);
  setAgentationOutputLevel(detailLevel === "Mega" ? "Forensic" : detailLevel);
};

const DETAIL_TABS_ATTRIBUTE = "data-react-scan-detail-tabs";

const styleDetailTab = (tabButton: HTMLButtonElement, isActive: boolean) => {
  Object.assign(tabButton.style, {
    padding: "3px 9px",
    borderRadius: "999px",
    border: "1px solid transparent",
    font: "500 11px/16px ui-sans-serif, system-ui, sans-serif",
    cursor: "pointer",
    transition: "background-color 150ms ease-out, color 150ms ease-out",
    background: isActive ? "rgba(142, 97, 227, 0.22)" : "rgba(255, 255, 255, 0.06)",
    color: isActive ? "#cdb8ff" : "rgba(255, 255, 255, 0.6)",
    borderColor: isActive ? "rgba(142, 97, 227, 0.45)" : "transparent",
  });
};

const renderDetailTabs = (tabsContainer: HTMLElement) => {
  const activeLevel = readDetailLevel();
  for (const tabButton of Array.from(tabsContainer.querySelectorAll("button"))) {
    styleDetailTab(tabButton, tabButton.dataset.level === activeLevel);
  }
};

const injectDetailTabs = (popup: Element) => {
  if (popup.querySelector(`[${DETAIL_TABS_ATTRIBUTE}]`)) return;
  const tabsContainer = document.createElement("div");
  tabsContainer.setAttribute(DETAIL_TABS_ATTRIBUTE, "");
  tabsContainer.setAttribute("role", "tablist");
  tabsContainer.setAttribute("aria-label", "Nivel de detalle");
  Object.assign(tabsContainer.style, {
    display: "flex",
    flexWrap: "wrap",
    gap: "4px",
    marginBottom: "8px",
  });
  for (const detailOption of DETAIL_LEVEL_OPTIONS) {
    const tabButton = document.createElement("button");
    tabButton.type = "button";
    tabButton.textContent = detailOption.label;
    tabButton.dataset.level = detailOption.id;
    tabButton.setAttribute("role", "tab");
    tabButton.title =
      detailOption.id === "Mega"
        ? "Forense + contexto de react-scan: componente, props, fuente, CSS aplicado y cambios probados"
        : `Nivel de detalle: ${detailOption.label}`;
    tabButton.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      setDetailLevel(detailOption.id);
      renderDetailTabs(tabsContainer);
    });
    tabsContainer.appendChild(tabButton);
  }
  popup.prepend(tabsContainer);
  renderDetailTabs(tabsContainer);
};

const detailTabRoots = new WeakSet<ShadowRoot>();

export const watchAnnotationPopups = () => {
  const agentationRoot = getAgentationRoot();
  if (!agentationRoot || detailTabRoots.has(agentationRoot)) return;
  detailTabRoots.add(agentationRoot);
  const injectIntoPopups = () => {
    for (const popup of Array.from(agentationRoot.querySelectorAll("[data-annotation-popup]"))) {
      injectDetailTabs(popup);
    }
  };
  injectIntoPopups();
  new MutationObserver(injectIntoPopups).observe(agentationRoot, {
    childList: true,
    subtree: true,
  });
  setDetailLevel(readDetailLevel());
};

const MARKER_LABEL_PREFIX = "Edit annotation";

// Markers only expose "Edit annotation N: <element>", so pair them with server annotations by element and order.
export const openAgentationMarker = (elementDescription: string, occurrenceIndex: number) => {
  const agentationRoot = getAgentationRoot();
  if (!agentationRoot || !elementDescription) return false;
  const matchingMarkers = Array.from(
    agentationRoot.querySelectorAll("button[data-annotation-marker]"),
  ).filter((marker) => {
    const markerLabel = marker.getAttribute("aria-label") ?? "";
    return markerLabel.startsWith(MARKER_LABEL_PREFIX) && markerLabel.includes(elementDescription);
  });
  const marker = matchingMarkers[occurrenceIndex] ?? matchingMarkers.at(-1);
  if (!(marker instanceof HTMLElement)) return false;
  marker.click();
  return true;
};

export interface AgentationMarkerColor {
  label: string;
  name: string;
  color: string;
}

export const AGENTATION_MARKER_COLORS: Array<AgentationMarkerColor> = [
  { label: "Indigo", name: "Índigo", color: "#6366f1" },
  { label: "Blue", name: "Azul", color: "#3b82f6" },
  { label: "Cyan", name: "Cian", color: "#06b6d4" },
  { label: "Green", name: "Verde", color: "#22c55e" },
  { label: "Yellow", name: "Amarillo", color: "#eab308" },
  { label: "Orange", name: "Naranja", color: "#f97316" },
  { label: "Red", name: "Rojo", color: "#ef4444" },
];

const getSettingsPanel = () => getAgentationRoot()?.querySelector("[data-agentation-settings-panel]") ?? null;

const readControlText = (input: HTMLInputElement) => {
  const settingsPanel = getSettingsPanel();
  const explicitLabel = input.id ? settingsPanel?.querySelector(`label[for="${input.id}"]`) : null;
  return [
    input.getAttribute("aria-label") ?? "",
    explicitLabel?.textContent ?? "",
    input.closest("label")?.textContent ?? "",
  ].join(" ");
};

const findSettingCheckbox = (labels: Array<string>) => {
  const settingsPanel = getSettingsPanel();
  if (!settingsPanel) return null;
  return (
    Array.from(settingsPanel.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')).find((input) => {
      const controlText = readControlText(input);
      return labels.some((label) => controlText.includes(label));
    }) ?? null
  );
};

export const readAgentationSetting = (labels: Array<string>) => {
  const checkbox = findSettingCheckbox(labels);
  return { isAvailable: Boolean(checkbox), isChecked: Boolean(checkbox?.checked), isDisabled: Boolean(checkbox?.disabled) };
};

export const toggleAgentationSetting = (labels: Array<string>) => {
  const checkbox = findSettingCheckbox(labels);
  if (checkbox && !checkbox.disabled) checkbox.click();
};

export const readAgentationMarkerColor = () => {
  const settingsPanel = getSettingsPanel();
  const selectedButton = settingsPanel
    ? Array.from(settingsPanel.querySelectorAll("button[aria-label]")).find(
        (button) =>
          AGENTATION_MARKER_COLORS.some((markerColor) => markerColor.label === button.getAttribute("aria-label")) &&
          String(button.className).includes("selected"),
      )
    : null;
  return selectedButton?.getAttribute("aria-label") ?? null;
};

export const setAgentationMarkerColor = (label: string) => {
  const colorButton = getSettingsPanel()?.querySelector(`button[aria-label="${label}"]`);
  if (colorButton instanceof HTMLElement) colorButton.click();
};
