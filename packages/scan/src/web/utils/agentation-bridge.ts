import {
  AGENTATION_DETAIL_LEVEL_KEY,
  AGENTATION_PALETTE_BOTTOM_PX,
  AGENTATION_PORTAL_SELECTOR,
  MOCKUP_ARM_GRACE_MS,
} from "~web/constants";
import { signalOutputPreview } from "~web/state";
import type { AgentationAnnotation } from "./agentation-server";
import { AGENTATION_TRANSLATIONS } from "./agentation-translations";
import { closeBoardArm, injectBoardActions, refreshBoardActions } from "./board-delivery";
import { buildDraftAnnotation } from "./build-draft-annotation";
import { buildLensApiUrl } from "./build-lens-api-url";
import {
  ANNOTATION_LABELS,
  type AnnotationPriority,
  DEFAULT_PRIORITY,
  PRIORITY_OPTIONS,
} from "./annotation-priority";
import { readLocalStorage, saveLocalStorage } from "./helpers";
import { DEFAULT_MOCKUP_MODE, MOCKUP_MODES, type MockupMode } from "./mockup-modes";
import { DESIGN_REFERENCES_PATH, type DesignReference } from "./design-references";
import { findIconSet, loadIconLibrary, saveIconChoice, signalIconLibrary } from "./icon-library";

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

export const DETAIL_LEVEL_DESCRIPTIONS: Record<AgentationDetailLevel, string> = {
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
export const isMockupArmed = () => Boolean(armedMockup);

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

const ICON_PICKER_ATTRIBUTE = "data-react-scan-icon-picker";

// Shows the default icon library and lets the style be picked right from the popup; the choice becomes the new default.
const createIconPicker = () => {
  const pickerContainer = document.createElement("div");
  pickerContainer.setAttribute(ICON_PICKER_ATTRIBUTE, "");
  Object.assign(pickerContainer.style, { display: "flex", flexDirection: "column", gap: "4px", marginBottom: "6px" });
  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.setAttribute("aria-haspopup", "listbox");
  trigger.title = "Librería y estilo de iconos que usa Claude";
  const triggerLabel = document.createElement("span");
  triggerLabel.textContent = "Iconos";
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
  optionList.setAttribute("aria-label", "Estilo de iconos");
  Object.assign(optionList.style, {
    display: "none",
    flexWrap: "wrap",
    gap: "4px",
    padding: "6px",
    borderRadius: "4px",
    background: "#141414",
    border: `1px solid ${SCAN_BORDER}`,
  });

  let isOpen = false;
  const render = () => {
    const { status, choice } = signalIconLibrary.peek();
    const iconSet = findIconSet(choice?.set);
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
      status === "ready"
        ? choice
          ? `${choice.nombre} · ${choice.estilo}`
          : "Sin librería fija"
        : status === "error"
          ? "Sin conexión con el lens"
          : "Cargando…";
    triggerChevron.style.transform = isOpen ? "rotate(180deg)" : "none";
    optionList.style.display = isOpen && iconSet ? "flex" : "none";
    optionList.replaceChildren(
      ...(iconSet?.styles ?? []).map((styleSlug) => {
        const styleButton = document.createElement("button");
        styleButton.type = "button";
        styleButton.textContent = styleSlug;
        styleButton.setAttribute("role", "option");
        styleButton.setAttribute("aria-selected", String(choice?.estilo === styleSlug));
        styleScanButton(styleButton, choice?.estilo === styleSlug);
        Object.assign(styleButton.style, { height: "24px", padding: "0 8px" });
        styleButton.addEventListener(
          "click",
          stopAndRun(() => {
            isOpen = false;
            saveIconChoice(iconSet?.set ?? "", styleSlug).then(render, render);
          }),
        );
        return styleButton;
      }),
    );
  };

  trigger.addEventListener(
    "click",
    stopAndRun(() => {
      isOpen = !isOpen;
      render();
    }),
  );
  pickerContainer.append(trigger, optionList);
  render();
  loadIconLibrary().then(render, render);
  return pickerContainer;
};

interface ArmedReferences {
  references: Array<DesignReference>;
  armedAt: number;
  closedAt: number | null;
  comment: string;
}

const REFERENCES_PANEL_ATTRIBUTE = "data-react-scan-references";
let armedReferences: ArmedReferences | null = null;

// Same claim rule as the mockup chip: the next new annotation with the same comment takes the picked references.
export const consumeArmedReferences = (annotation: AgentationAnnotation): Array<DesignReference> => {
  if (armedReferences?.closedAt && Date.now() - armedReferences.closedAt > MOCKUP_ARM_GRACE_MS) {
    armedReferences = null;
  }
  if (!armedReferences?.references.length) return [];
  const createdAt = annotation.timestamp ?? (Date.parse(annotation.createdAt ?? "") || 0);
  const windowEnd = (armedReferences.closedAt ?? Date.now()) + MOCKUP_ARM_GRACE_MS;
  if (createdAt < armedReferences.armedAt || createdAt > windowEnd) return [];
  if ((annotation.comment ?? "").trim() !== armedReferences.comment) return [];
  const { references } = armedReferences;
  armedReferences = null;
  return references;
};

const createReferenceControls = (popup: Element) => {
  const searchButton = document.createElement("button");
  searchButton.type = "button";
  searchButton.innerHTML = `${IMAGES_SVG}<span>Ver cómo lo hacen otros</span>`;
  searchButton.title = "Busca pantallas reales parecidas en tu librería de Mobbin";
  const panel = document.createElement("div");
  panel.setAttribute(REFERENCES_PANEL_ATTRIBUTE, "");
  Object.assign(panel.style, { display: "none", flexDirection: "column", gap: "6px", marginBottom: "6px" });
  const status = document.createElement("div");
  Object.assign(status.style, { font: SCAN_FONT, fontSize: "10.5px", color: "#777" });
  const grid = document.createElement("div");
  Object.assign(grid.style, { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "4px" });
  panel.append(status, grid);

  let foundReferences: Array<DesignReference> = [];
  const selectedIds = new Set<number>();

  const syncArmed = () => {
    const references = foundReferences.filter((reference) => selectedIds.has(reference.id));
    armedReferences = references.length
      ? { references, armedAt: armedReferences?.armedAt ?? Date.now(), closedAt: null, comment: readPopupComment(popup) }
      : null;
  };

  const renderGrid = () => {
    grid.replaceChildren(
      ...foundReferences.map((reference) => {
        const isSelected = selectedIds.has(reference.id);
        const tile = document.createElement("button");
        tile.type = "button";
        tile.title = `${reference.app} · ${reference.titulo}`;
        tile.setAttribute("aria-pressed", String(isSelected));
        Object.assign(tile.style, {
          position: "relative",
          height: "96px",
          padding: "0",
          overflow: "hidden",
          borderRadius: "4px",
          cursor: "pointer",
          background: "#141414",
          border: `1.5px solid ${isSelected ? SCAN_ACCENT : SCAN_BORDER}`,
        });
        const thumb = document.createElement("img");
        thumb.src = buildLensApiUrl(reference.miniatura);
        thumb.alt = reference.titulo;
        thumb.loading = "lazy";
        Object.assign(thumb.style, { width: "100%", height: "100%", objectFit: "cover", objectPosition: "top" });
        const caption = document.createElement("span");
        caption.textContent = reference.app;
        Object.assign(caption.style, {
          position: "absolute",
          left: "0",
          right: "0",
          bottom: "0",
          padding: "2px 4px",
          font: SCAN_FONT,
          fontSize: "9.5px",
          color: "#fff",
          background: "rgba(0, 0, 0, 0.7)",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
          textAlign: "left",
        });
        tile.append(thumb, caption);
        tile.addEventListener(
          "click",
          stopAndRun(() => {
            if (selectedIds.has(reference.id)) selectedIds.delete(reference.id);
            else selectedIds.add(reference.id);
            syncArmed();
            renderStatus();
            renderGrid();
          }),
        );
        return tile;
      }),
    );
  };

  const renderStatus = (message?: string) => {
    status.textContent =
      message ??
      (selectedIds.size
        ? `${selectedIds.size} elegida${selectedIds.size === 1 ? "" : "s"}: van adjuntas a la anotación`
        : "Toca las que quieras adjuntar como referencia");
  };

  const search = () => {
    const comment = readPopupComment(popup);
    if (!comment) {
      panel.style.display = "flex";
      renderStatus("Escribe primero qué quieres cambiar");
      return;
    }
    panel.style.display = "flex";
    renderStatus("Buscando pantallas parecidas…");
    grid.replaceChildren();
    fetch(buildLensApiUrl(DESIGN_REFERENCES_PATH), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ comentario: comment, elemento: lastAnnotationTarget?.tagName.toLowerCase() ?? "" }),
    })
      .then((response) => response.json())
      .then((result: { referencias?: Array<DesignReference>; error?: string }) => {
        foundReferences = result.referencias ?? [];
        selectedIds.clear();
        syncArmed();
        if (result.error) renderStatus(`No se pudo buscar: ${result.error}`);
        else if (!foundReferences.length) renderStatus("No encontré pantallas parecidas");
        else renderStatus();
        renderGrid();
      })
      .catch(() => renderStatus("No se pudo buscar. ¿Está corriendo el playground del lens (:4330)?"));
  };

  styleScanButton(searchButton, false);
  Object.assign(searchButton.style, { width: "100%", marginBottom: "6px" });
  searchButton.addEventListener("click", stopAndRun(search));
  popup.addEventListener("input", () => {
    if (armedReferences && !armedReferences.closedAt) armedReferences.comment = readPopupComment(popup);
  });
  return { searchButton, panel };
};

interface ArmedTags {
  priority: AnnotationPriority;
  labels: Array<string>;
  armedAt: number;
  closedAt: number | null;
  comment: string;
}

const TAGS_ROW_ATTRIBUTE = "data-react-scan-tags";
let armedTags: ArmedTags | null = null;

export const consumeArmedTags = (annotation: AgentationAnnotation) => {
  if (armedTags?.closedAt && Date.now() - armedTags.closedAt > MOCKUP_ARM_GRACE_MS) armedTags = null;
  if (!armedTags) return null;
  const createdAt = annotation.timestamp ?? (Date.parse(annotation.createdAt ?? "") || 0);
  const windowEnd = (armedTags.closedAt ?? Date.now()) + MOCKUP_ARM_GRACE_MS;
  if (createdAt < armedTags.armedAt || createdAt > windowEnd) return null;
  if ((annotation.comment ?? "").trim() !== armedTags.comment) return null;
  const { priority, labels } = armedTags;
  armedTags = null;
  return priority === DEFAULT_PRIORITY && !labels.length ? null : { priority, labels };
};

const createTagControls = (popup: Element) => {
  const row = document.createElement("div");
  row.setAttribute(TAGS_ROW_ATTRIBUTE, "");
  Object.assign(row.style, { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px", marginBottom: "6px" });
  let priority: AnnotationPriority = DEFAULT_PRIORITY;
  const selectedLabels = new Set<string>();

  const syncArmed = () => {
    armedTags = {
      priority,
      labels: ANNOTATION_LABELS.filter((label) => selectedLabels.has(label)),
      armedAt: armedTags?.armedAt ?? Date.now(),
      closedAt: null,
      comment: readPopupComment(popup),
    };
  };

  const styleChip = (chip: HTMLButtonElement, isActive: boolean, activeColor: string) => {
    Object.assign(chip.style, {
      height: "22px",
      padding: "0 7px",
      borderRadius: "4px",
      font: SCAN_FONT,
      fontSize: "10.5px",
      cursor: "pointer",
      background: isActive ? `${activeColor}26` : "#141414",
      border: `1px solid ${isActive ? `${activeColor}99` : SCAN_BORDER}`,
      color: isActive ? activeColor : "#888",
    });
  };

  const priorityChips = PRIORITY_OPTIONS.map((priorityOption) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.textContent = priorityOption.label;
    chip.title = `Prioridad ${priorityOption.label.toLowerCase()}`;
    chip.addEventListener(
      "click",
      stopAndRun(() => {
        priority = priorityOption.id;
        syncArmed();
        render();
      }),
    );
    return { chip, priorityOption };
  });
  const separator = document.createElement("span");
  Object.assign(separator.style, { width: "1px", height: "14px", margin: "0 2px", background: SCAN_BORDER });
  const labelChips = ANNOTATION_LABELS.map((label) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.textContent = label;
    chip.addEventListener(
      "click",
      stopAndRun(() => {
        if (selectedLabels.has(label)) selectedLabels.delete(label);
        else selectedLabels.add(label);
        syncArmed();
        render();
      }),
    );
    return { chip, label };
  });

  const render = () => {
    for (const { chip, priorityOption } of priorityChips) {
      styleChip(chip, priorityOption.id === priority, priorityOption.id === DEFAULT_PRIORITY ? "#cdb8ff" : priorityOption.color);
    }
    for (const { chip, label } of labelChips) styleChip(chip, selectedLabels.has(label), "#cdb8ff");
  };

  row.append(...priorityChips.map(({ chip }) => chip), separator, ...labelChips.map(({ chip }) => chip));
  popup.addEventListener("input", () => {
    if (armedTags && !armedTags.closedAt) armedTags.comment = readPopupComment(popup);
  });
  render();
  return row;
};

const COMPACT_ICON_BUTTON_PX = "30px";

// The text box comes first; under it one compact row (what kind / how urgent, then mockup, preview and "how
// others do it" as icons). Detail level, icon library and the full tag list fold under "Más".
const toIconButton = (button: HTMLButtonElement, title: string) => {
  const label = button.querySelector("span");
  if (label) label.style.display = "none";
  button.title = title;
  button.setAttribute("aria-label", title);
  Object.assign(button.style, { width: COMPACT_ICON_BUTTON_PX, padding: "0", flex: "none", borderRadius: "8px" });
};

const describeTags = () => {
  const priority = armedTags?.priority ?? DEFAULT_PRIORITY;
  const priorityLabel = PRIORITY_OPTIONS.find((option) => option.id === priority)?.label ?? "Normal";
  return [priorityLabel, ...(armedTags?.labels ?? [])].join(" · ");
};

const injectDetailTabs = (popup: Element) => {
  if (popup.querySelector(`[${DETAIL_TABS_ATTRIBUTE}]`)) return;
  if (armedMockup && !armedMockup.closedAt) armedMockup = null;
  if (armedReferences && !armedReferences.closedAt) armedReferences = null;
  if (armedTags && !armedTags.closedAt) armedTags = null;
  const { mockupChip, modesRow } = createMockupControls(popup);
  const { searchButton, panel } = createReferenceControls(popup);
  const previewButton = createPreviewButton(popup);
  toIconButton(mockupChip, "Pedir un mockup");
  toIconButton(previewButton, "Vista previa de lo que recibe el agente");
  toIconButton(searchButton, "Ver cómo lo hacen otros");

  const morePanel = document.createElement("div");
  Object.assign(morePanel.style, { display: "none", flexDirection: "column", gap: "6px", marginTop: "6px" });
  morePanel.append(createDetailPicker(), createIconPicker(), createTagControls(popup));

  const summaryChip = document.createElement("button");
  summaryChip.type = "button";
  summaryChip.innerHTML = `<span></span>${CHEVRON_SVG}`;
  styleScanButton(summaryChip, false);
  Object.assign(summaryChip.style, { borderRadius: "99px", font: "500 11.5px/1 Inter, ui-sans-serif, system-ui, sans-serif", maxWidth: "150px", overflow: "hidden" });
  const renderSummary = () => {
    const text = describeTags();
    const label = summaryChip.querySelector("span");
    if (label && label.textContent !== text) label.textContent = text;
    summaryChip.title = morePanel.style.display === "none" ? "Más: detalle, íconos, tipo y prioridad" : "Ocultar opciones";
  };
  summaryChip.addEventListener(
    "click",
    stopAndRun(() => {
      morePanel.style.display = morePanel.style.display === "none" ? "flex" : "none";
      const chevron = summaryChip.querySelector("svg");
      if (chevron) chevron.style.transform = morePanel.style.display === "none" ? "" : "rotate(180deg)";
      renderSummary();
    }),
  );
  morePanel.addEventListener("click", () => requestAnimationFrame(renderSummary));

  const compactRow = document.createElement("div");
  compactRow.setAttribute(DETAIL_TABS_ATTRIBUTE, "");
  Object.assign(compactRow.style, { display: "flex", alignItems: "center", gap: "6px", marginTop: "8px" });
  const spacer = document.createElement("span");
  spacer.style.flex = "1";
  compactRow.append(summaryChip, spacer, mockupChip, previewButton, searchButton);

  const extras = document.createElement("div");
  extras.append(compactRow, modesRow, panel, morePanel);
  // The text box and the buttons share one wrapper: the extras go right above the buttons, under the text.
  const editorActions = popup.querySelector("[data-editor-actions]");
  if (editorActions) editorActions.insertAdjacentElement("beforebegin", extras);
  else popup.append(extras);
  (popup as HTMLElement).style.borderRadius = "20px";
  renderSummary();
  injectBoardActions(popup);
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
    if (!openPopups.length && armedTags && !armedTags.closedAt) {
      armedTags = { ...armedTags, closedAt: Date.now() };
    }
    if (!openPopups.length) closeBoardArm();
    for (const popup of openPopups) refreshBoardActions(popup);
    if (!openPopups.length && armedReferences && !armedReferences.closedAt) {
      armedReferences = { ...armedReferences, closedAt: Date.now() };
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
