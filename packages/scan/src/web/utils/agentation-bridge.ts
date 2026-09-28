import {
  AGENTATION_DETAIL_LEVEL_KEY,
  AGENTATION_PALETTE_BOTTOM_PX,
  AGENTATION_PORTAL_SELECTOR,
  MOCKUP_ARM_GRACE_MS,
} from "~web/constants";
import { signalOutputPreview } from "~web/state";
import type { AgentationAnnotation } from "./agentation-server";
import { AGENTATION_TRANSLATIONS } from "./agentation-translations";
import { buildDraftAnnotation } from "./build-draft-annotation";
import { readLocalStorage, saveLocalStorage } from "./helpers";
import { DEFAULT_MOCKUP_MODE, MOCKUP_MODES, type MockupMode } from "./mockup-modes";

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
}`;
const getAgentationRoot = (): ShadowRoot | null => {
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
    if (existingStyle.textContent !== HIDE_TOOLBAR_CSS)
      existingStyle.textContent = HIDE_TOOLBAR_CSS;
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
const SCAN_FONT = "500 11px/16px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
const SCAN_BORDER = "#222";
const SCAN_ACCENT = "#8e61e3";

const DETAIL_LEVEL_DESCRIPTIONS: Record<AgentationDetailLevel, string> = {
  Compact: "Una línea: elemento y pedido",
  Standard: "Ruta, componente y pedido",
  Detailed: "Más clases, posición y texto cercano",
  Forensic: "Estilos, entorno y elementos cercanos",
  Mega: "Forense + contexto de react-scan",
};

const CHEVRON_SVG = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`;
const EYE_SVG = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>`;
const IMAGES_SVG = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/></svg>`;

const styleScanButton = (button: HTMLButtonElement, isActive: boolean) => {
  Object.assign(button.style, {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "6px",
    minWidth: "0",
    height: "28px",
    padding: "0 10px",
    borderRadius: "4px",
    font: SCAN_FONT,
    cursor: "pointer",
    whiteSpace: "nowrap",
    transition: "background-color 150ms ease-out, border-color 150ms ease-out, color 150ms ease-out",
    background: isActive ? "rgba(142, 97, 227, 0.18)" : "#141414",
    border: `1px solid ${isActive ? SCAN_ACCENT : SCAN_BORDER}`,
    color: isActive ? "#cdb8ff" : "#ccc",
  });
};

const stopAndRun = (action: () => void) => (event: Event) => {
  event.preventDefault();
  event.stopPropagation();
  action();
};

const createDetailPicker = () => {
  const pickerContainer = document.createElement("div");
  pickerContainer.setAttribute(DETAIL_TABS_ATTRIBUTE, "");
  Object.assign(pickerContainer.style, {
    display: "flex",
    flexDirection: "column",
    gap: "4px",
    marginBottom: "6px",
  });
  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.setAttribute("aria-haspopup", "listbox");
  trigger.title = "Cuánto detalle recibe el agente";
  const triggerLabel = document.createElement("span");
  triggerLabel.textContent = "Detalle";
  triggerLabel.style.color = "#777";
  const triggerValue = document.createElement("span");
  Object.assign(triggerValue.style, {
    flex: "1",
    minWidth: "0",
    overflow: "hidden",
    textOverflow: "ellipsis",
    textAlign: "left",
    color: "#fff",
  });
  const triggerChevron = document.createElement("span");
  triggerChevron.innerHTML = CHEVRON_SVG;
  Object.assign(triggerChevron.style, { display: "flex", color: "#777" });
  trigger.append(triggerLabel, triggerValue, triggerChevron);

  const optionList = document.createElement("div");
  optionList.setAttribute("role", "listbox");
  optionList.setAttribute("aria-label", "Nivel de detalle");
  Object.assign(optionList.style, {
    display: "none",
    flexDirection: "column",
    padding: "4px 0",
    borderRadius: "4px",
    background: "#141414",
    border: `1px solid ${SCAN_BORDER}`,
  });

  let isOpen = false;
  const optionButtons = DETAIL_LEVEL_OPTIONS.map((detailOption) => {
    const optionButton = document.createElement("button");
    optionButton.type = "button";
    optionButton.setAttribute("role", "option");
    optionButton.dataset.level = detailOption.id;
    const optionLabel = document.createElement("span");
    optionLabel.textContent = detailOption.label;
    const optionDescription = document.createElement("span");
    optionDescription.textContent = DETAIL_LEVEL_DESCRIPTIONS[detailOption.id];
    Object.assign(optionDescription.style, { fontSize: "10px", lineHeight: "14px", color: "#666" });
    optionButton.append(optionLabel, optionDescription);
    Object.assign(optionButton.style, {
      display: "flex",
      flexDirection: "column",
      alignItems: "flex-start",
      gap: "1px",
      width: "100%",
      padding: "5px 10px",
      border: "none",
      background: "transparent",
      font: SCAN_FONT,
      textAlign: "left",
      cursor: "pointer",
    });
    optionButton.addEventListener("mouseenter", () => {
      optionButton.style.background = "#1e1e1e";
    });
    optionButton.addEventListener("mouseleave", () => {
      optionButton.style.background = "transparent";
    });
    return { optionButton, optionLabel };
  });

  const render = () => {
    const activeLevel = readDetailLevel();
    styleScanButton(trigger, false);
    Object.assign(trigger.style, {
      justifyContent: "flex-start",
      gap: "8px",
      width: "100%",
      padding: "0 8px",
      border: `1px solid ${isOpen ? SCAN_ACCENT : SCAN_BORDER}`,
    });
    trigger.setAttribute("aria-expanded", String(isOpen));
    triggerValue.textContent =
      DETAIL_LEVEL_OPTIONS.find((detailOption) => detailOption.id === activeLevel)?.label ?? activeLevel;
    triggerChevron.style.transform = isOpen ? "rotate(180deg)" : "none";
    optionList.style.display = isOpen ? "flex" : "none";
    for (const { optionButton, optionLabel } of optionButtons) {
      const isActive = optionButton.dataset.level === activeLevel;
      optionButton.setAttribute("aria-selected", String(isActive));
      optionLabel.style.color = isActive ? "#cdb8ff" : "#ccc";
    }
  };

  trigger.addEventListener(
    "click",
    stopAndRun(() => {
      isOpen = !isOpen;
      render();
    }),
  );
  for (const { optionButton } of optionButtons) {
    optionButton.addEventListener(
      "click",
      stopAndRun(() => {
        const selectedLevel = DETAIL_LEVEL_OPTIONS.find(
          (detailOption) => detailOption.id === optionButton.dataset.level,
        );
        if (selectedLevel) setDetailLevel(selectedLevel.id);
        isOpen = false;
        render();
      }),
    );
    optionList.appendChild(optionButton);
  }
  pickerContainer.append(trigger, optionList);
  render();
  return pickerContainer;
};

const REACT_SCAN_ROOT_SELECTOR = "#react-scan-root";
let lastAnnotationTarget: Element | null = null;

const isOverlayElement = (element: Element) =>
  Boolean(element.closest(AGENTATION_PORTAL_SELECTOR) || element.closest(REACT_SCAN_ROOT_SELECTOR));

// Agentation opens its popup from the element under the pointer, but never exposes which one, so remember it ourselves.
const IGNORED_POINTER_SOURCES_SELECTOR =
  "[data-annotation-popup], [data-agentation-toolbar], #react-scan-root";

const rememberAnnotationTarget = (event: PointerEvent) => {
  const isFromOverlayUi = event
    .composedPath()
    .some(
      (pathNode) =>
        pathNode instanceof Element && pathNode.matches(IGNORED_POINTER_SOURCES_SELECTOR),
    );
  if (isFromOverlayUi) return;
  const pageElement = document
    .elementsFromPoint(event.clientX, event.clientY)
    .find(
      (candidate) =>
        !isOverlayElement(candidate) &&
        candidate !== document.documentElement &&
        candidate !== document.body,
    );
  if (pageElement) lastAnnotationTarget = pageElement;
};

const readPopupComment = (popup: Element) => popup.querySelector("textarea")?.value.trim() ?? "";

const createPreviewButton = (popup: Element) => {
  const previewButton = document.createElement("button");
  previewButton.type = "button";
  previewButton.innerHTML = `${EYE_SVG}<span>Vista previa</span>`;
  previewButton.title = "Ver lo que recibe el agente en cada nivel";
  styleScanButton(previewButton, false);
  previewButton.style.flex = "1";
  previewButton.addEventListener(
    "click",
    stopAndRun(() => {
      if (!lastAnnotationTarget || !lastAnnotationTarget.isConnected) return;
      signalOutputPreview.value = {
        annotation: buildDraftAnnotation(
          lastAnnotationTarget,
          readPopupComment(popup) || "(sin comentario todavía)",
        ),
        detailLevel: readDetailLevel(),
      };
    }),
  );
  return previewButton;
};

interface ArmedMockup {
  mode: MockupMode;
  armedAt: number;
  closedAt: number | null;
  comment: string;
}

const MOCKUP_MODES_ATTRIBUTE = "data-react-scan-mockup-modes";
let armedMockup: ArmedMockup | null = null;

const dropExpiredMockup = () => {
  if (armedMockup?.closedAt && Date.now() - armedMockup.closedAt > MOCKUP_ARM_GRACE_MS)
    armedMockup = null;
};

// Agentation creates the annotation itself, so the mockup choice is remembered here and claimed by the next new annotation.
export const consumeArmedMockup = (annotation: AgentationAnnotation): MockupMode | null => {
  dropExpiredMockup();
  if (!armedMockup) return null;
  const createdAt = annotation.timestamp ?? (Date.parse(annotation.createdAt ?? "") || 0);
  const windowEnd = (armedMockup.closedAt ?? Date.now()) + MOCKUP_ARM_GRACE_MS;
  if (createdAt < armedMockup.armedAt || createdAt > windowEnd) return null;
  if ((annotation.comment ?? "").trim() !== armedMockup.comment) return null;
  const { mode } = armedMockup;
  armedMockup = null;
  return mode;
};

const renderMockupControls = (mockupChip: HTMLButtonElement, modesRow: HTMLElement) => {
  styleScanButton(mockupChip, Boolean(armedMockup));
  mockupChip.style.flex = "1";
  mockupChip.setAttribute("aria-pressed", String(Boolean(armedMockup)));
  modesRow.style.display = armedMockup ? "grid" : "none";
  for (const modeButton of Array.from(modesRow.querySelectorAll<HTMLButtonElement>("button"))) {
    const isActive = modeButton.dataset.mockupMode === armedMockup?.mode;
    styleScanButton(modeButton, isActive);
    modeButton.setAttribute("aria-pressed", String(isActive));
  }
};

const createMockupControls = (popup: Element) => {
  const mockupChip = document.createElement("button");
  mockupChip.type = "button";
  mockupChip.innerHTML = `${IMAGES_SVG}<span>Mockup ✦</span>`;
  mockupChip.title = "Convertir esta anotación en un pedido de mockup";
  const modesRow = document.createElement("div");
  modesRow.setAttribute(MOCKUP_MODES_ATTRIBUTE, "");
  modesRow.setAttribute("aria-label", "Tipo de mockup");
  Object.assign(modesRow.style, {
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: "4px",
    marginBottom: "6px",
  });
  for (const modeOption of MOCKUP_MODES) {
    const modeButton = document.createElement("button");
    modeButton.type = "button";
    modeButton.textContent = modeOption.label;
    modeButton.title = modeOption.description;
    modeButton.dataset.mockupMode = modeOption.value;
    modeButton.addEventListener(
      "click",
      stopAndRun(() => {
        if (armedMockup) armedMockup = { ...armedMockup, mode: modeOption.value };
        renderMockupControls(mockupChip, modesRow);
      }),
    );
    modesRow.appendChild(modeButton);
  }
  mockupChip.addEventListener(
    "click",
    stopAndRun(() => {
      armedMockup = armedMockup
        ? null
        : {
            mode: DEFAULT_MOCKUP_MODE,
            armedAt: Date.now(),
            closedAt: null,
            comment: readPopupComment(popup),
          };
      renderMockupControls(mockupChip, modesRow);
    }),
  );
  popup.addEventListener("input", () => {
    if (armedMockup && !armedMockup.closedAt) armedMockup.comment = readPopupComment(popup);
  });
  renderMockupControls(mockupChip, modesRow);
  return { mockupChip, modesRow };
};

const injectDetailTabs = (popup: Element) => {
  if (popup.querySelector(`[${DETAIL_TABS_ATTRIBUTE}]`)) return;
  if (armedMockup && !armedMockup.closedAt) armedMockup = null;
  const { mockupChip, modesRow } = createMockupControls(popup);
  const actionsRow = document.createElement("div");
  Object.assign(actionsRow.style, { display: "flex", gap: "6px", marginBottom: "6px" });
  actionsRow.append(mockupChip, createPreviewButton(popup));
  popup.prepend(createDetailPicker(), actionsRow, modesRow);
};

const detailTabRoots = new WeakSet<ShadowRoot>();

export const watchAnnotationPopups = () => {
  const agentationRoot = getAgentationRoot();
  if (!agentationRoot || detailTabRoots.has(agentationRoot)) return;
  detailTabRoots.add(agentationRoot);
  const injectIntoPopups = () => {
    const openPopups = Array.from(agentationRoot.querySelectorAll("[data-annotation-popup]"));
    if (!openPopups.length && armedMockup && !armedMockup.closedAt) {
      armedMockup = { ...armedMockup, closedAt: Date.now() };
    }
    for (const popup of openPopups) {
      injectDetailTabs(popup);
    }
  };
  document.addEventListener("pointerdown", rememberAnnotationTarget, true);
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

const getSettingsPanel = () =>
  getAgentationRoot()?.querySelector("[data-agentation-settings-panel]") ?? null;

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
    Array.from(settingsPanel.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')).find(
      (input) => {
        const controlText = readControlText(input);
        return labels.some((label) => controlText.includes(label));
      },
    ) ?? null
  );
};

export const readAgentationSetting = (labels: Array<string>) => {
  const checkbox = findSettingCheckbox(labels);
  return {
    isAvailable: Boolean(checkbox),
    isChecked: Boolean(checkbox?.checked),
    isDisabled: Boolean(checkbox?.disabled),
  };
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
          AGENTATION_MARKER_COLORS.some(
            (markerColor) => markerColor.label === button.getAttribute("aria-label"),
          ) && String(button.className).includes("selected"),
      )
    : null;
  return selectedButton?.getAttribute("aria-label") ?? null;
};

export const setAgentationMarkerColor = (label: string) => {
  const colorButton = getSettingsPanel()?.querySelector(`button[aria-label="${label}"]`);
  if (colorButton instanceof HTMLElement) colorButton.click();
};
