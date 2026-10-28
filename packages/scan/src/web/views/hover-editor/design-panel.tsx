import { useSignal } from "@preact/signals";
import type { ComponentChildren } from "preact";
import { useEffect, useMemo, useRef } from "preact/hooks";
import { Icon } from "~web/components/icon";
import {
  COPY_FEEDBACK_DURATION_MS,
  HOVER_EDITOR_PANEL_COLLAPSED_HEIGHT_PX,
  HOVER_EDITOR_PANEL_COLLAPSED_WIDTH_PX,
  HOVER_EDITOR_PANEL_CONTENT_DELAY_MS,
  HOVER_EDITOR_PANEL_OPEN_MS,
  HOVER_EDITOR_OUTLINE_COLOR,
  HOVER_EDITOR_PANEL_WIDTH_PX,
  HOVER_EDITOR_WIDGET_EASING,
} from "~web/constants";
import { describeElement } from "~web/utils/describe-element";
import { exportElementHtml } from "~web/utils/export-element-html";
import {
  formatEditsAsCss,
  formatEditsAsPrompt,
  getElementContext,
} from "~web/utils/format-style-edits";
import { getAppliedStyles } from "~web/utils/get-applied-styles";
import { getMediaConditions } from "~web/utils/get-media-conditions";
import { isDefaultDeclaration } from "~web/utils/is-default-declaration";
import { cn } from "~web/utils/helpers";
import { parseTranslate } from "~web/utils/parse-translate";
import { sendEditorChanges } from "~web/utils/send-editor-changes";
import {
  applyStyleEdit,
  duplicateElement,
  forceElementState,
  getInsertedElements,
  getMovedElements,
  getStyleEdits,
  resetStyleEdits,
  signalStyleEditsVersion,
} from "~web/utils/style-edits";
import {
  type EditorTab,
  editorCommands,
  signalEditorTab,
  signalMockupRequestTarget,
  signalSaveComponentTarget,
} from "~web/state";
import { CodeEditor } from "./code-editor";
import { CodeRules } from "./code-rules";
import { getDestinationLabel, readSavedDestination } from "../toolbar/agentation-send-bar";
import { LENGTH_UNITS, SPACING_UNITS, convertLength } from "~web/utils/convert-length";
import { ColorSwatchButton } from "./color-swatch-button";
import { EditableValue } from "./editable-value";
import { BackgroundSection } from "./background-section";
import { BoxShadowSection } from "./box-shadow-section";
import { TextShadowSection } from "./text-shadow-section";
import { TypographySection } from "./typography-section";
import { findBackgroundAncestor, formatCssColor, isTransparentColor } from "~web/utils/read-css-color";
import { SpacingHandle, type SpacingSide } from "./spacing-handle";
import { SpacingPresets } from "./spacing-presets";
import { RadiusSection } from "./radius-section";
import { SizeSection } from "./size-section";
import { StyleTemplateBar } from "./style-template-bar";
import { FilterSliders } from "./filter-sliders";
import {
  type PanelBox,
  getPageAttributes,
  getPanelPosition,
} from "./style-panel";

interface DesignPanelProps {
  element: Element;
  box: PanelBox;
  transition?: string;
  isEmbedded?: boolean;
  onClose: () => void;
}

interface SectionProps {
  title: string;
  summary: string;
  swatch?: string;
  hasChanges: boolean;
  children: ComponentChildren;
}

interface FieldProps {
  label: ComponentChildren;
  title: string;
  children: ComponentChildren;
}

interface ColorFieldProps {
  value: string;
  onChange: (value: string) => void;
}

interface CycleFieldProps {
  value: string;
  options: Array<string>;
  onChange: (value: string) => void;
}

interface PanelTabOption {
  id: EditorTab;
  label: string;
}

type PositionAxis = "x" | "y";

const PANEL_TABS: Array<PanelTabOption> = [
  { id: "design", label: "Diseño" },
  { id: "code", label: "Código" },
  { id: "html", label: "HTML" },
  { id: "chat", label: "Chat" },
];

const POSITION_OPTIONS = ["static", "relative", "absolute", "sticky", "fixed"];
const POSITION_OFFSETS = [
  { property: "top", label: "T" },
  { property: "right", label: "R" },
  { property: "bottom", label: "B" },
  { property: "left", label: "L" },
];

const STATE_OPTIONS = [":hover", ":focus", ":active", ":focus-visible", "::before", "::after"];
const BORDER_STYLE_VALUES = ["none", "solid", "dashed", "dotted", "double"];

const PANEL_CORNER_RADIUS = "16px";
const COLLAPSED_CLIP_PATH = `inset(0 calc(100% - ${HOVER_EDITOR_PANEL_COLLAPSED_WIDTH_PX}px) calc(100% - ${HOVER_EDITOR_PANEL_COLLAPSED_HEIGHT_PX}px) 0 round ${PANEL_CORNER_RADIUS})`;
const EXPANDED_CLIP_PATH = `inset(0 0 0 0 round ${PANEL_CORNER_RADIUS})`;

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const elementKeys = new WeakMap<Element, number>();
let nextElementKey = 1;

const getElementKey = (element: Element) => {
  const existingKey = elementKeys.get(element);
  if (existingKey) return existingKey;
  const elementKey = nextElementKey++;
  elementKeys.set(element, elementKey);
  return elementKey;
};

const PANEL_DRAG_AREA_SELECTOR = "[data-panel-drag-area]";

// The widget moves itself on any pointerdown that bubbles up to it; only the header should do that.
const keepDragInsidePanel = (event: PointerEvent) => {
  const target = event.target;
  const isDragArea = target instanceof Element && Boolean(target.closest(PANEL_DRAG_AREA_SELECTOR));
  const isHeaderButton = target instanceof Element && Boolean(target.closest("button"));
  if (!isDragArea || isHeaderButton) event.stopPropagation();
};

const SPACING_SIDES: Array<SpacingSide> = ["top", "right", "bottom", "left"];

const TREE_INDENT_PX = 10;
const MAX_TREE_CHILDREN = 20;

const getAncestors = (element: Element) => {
  const ancestors: Array<Element> = [];
  let currentAncestor = element.parentElement;
  while (currentAncestor && currentAncestor !== document.documentElement) {
    ancestors.unshift(currentAncestor);
    currentAncestor = currentAncestor.parentElement;
  }
  return ancestors;
};

const formatNumber = (value: number) => `${Math.round(value * 100) / 100}`;

// Everything past the box starts folded with its value as a summary, so the panel reads as an index; a lime dot marks
// the sections you changed even while they're closed.
const Section = ({ title, summary, swatch, hasChanges, children }: SectionProps) => {
  const isOpen = useSignal(false);
  return (
    <div className={cn("lens-design-section", isOpen.value && "is-open")}>
      <button
        type="button"
        aria-expanded={isOpen.value}
        onClick={() => {
          isOpen.value = !isOpen.value;
        }}
        className="lens-design-section-head"
      >
        <span className="lens-design-section-title">
          {title}
          {hasChanges && <i className="lens-design-dot" aria-label="Con cambios" />}
        </span>
        {!isOpen.value && (
          <span className="lens-design-section-summary">
            {swatch && <span className="lens-card-swatch" style={{ background: swatch }} />}
            {summary}
          </span>
        )}
        <Icon name="icon-chevron-right" size={13} className={cn("shrink-0 transition-transform", isOpen.value && "rotate-90")} />
      </button>
      {isOpen.value && <div className="lens-design-section-body">{children}</div>}
    </div>
  );
};

const Field = ({ label, title, children }: FieldProps) => (
  <div className="lens-design-field">
    <span className="lens-design-field-label" title={title}>
      {label}
    </span>
    {children}
  </div>
);

const ColorField = ({ value, onChange }: ColorFieldProps) => (
  <ColorSwatchButton value={value} onChange={onChange} label={formatCssColor(value)} />
);

const InheritedBackground = ({ element }: { element: Element }) => {
  const backgroundAncestor = findBackgroundAncestor(element);
  if (!backgroundAncestor) return null;
  const ancestorStyle = getComputedStyle(backgroundAncestor);
  const ancestorLabel = `${backgroundAncestor.tagName.toLowerCase()}${
    backgroundAncestor.classList[0] ? `.${backgroundAncestor.classList[0]}` : ""
  }`;
  return (
    <button
      type="button"
      title="Seleccionar el elemento que pinta este fondo"
      onClick={() => editorCommands.selectElement(backgroundAncestor)}
      className="flex items-center gap-2 min-w-0 h-7 px-2 rounded-lg bg-white/[0.04] text-left text-[11px] text-[#a3a3a3] hover:text-white hover:bg-white/[0.07]"
    >
      <span
        className="w-3.5 h-3.5 shrink-0 rounded-sm"
        style={{
          background: ancestorStyle.backgroundImage !== "none" ? ancestorStyle.backgroundImage : ancestorStyle.backgroundColor,
          border: "1px solid #333",
        }}
      />
      <span className="min-w-0 truncate">
        Viene de <span className="text-white">{ancestorLabel}</span>
        {ancestorStyle.backgroundImage === "none" && ` · ${formatCssColor(ancestorStyle.backgroundColor)}`}
      </span>
      <span className="ml-auto shrink-0 text-[#c6f432]">Ir</span>
    </button>
  );
};

const CycleField = ({ value, options, onChange }: CycleFieldProps) => (
  <button
    type="button"
    title="Click para cambiar"
    onClick={() => onChange(options[(options.indexOf(value) + 1) % options.length])}
    className="px-1 rounded font-semibold hover:bg-white/10"
  >
    {value}
  </button>
);

export const DesignPanel = ({
  element,
  box,
  transition,
  isEmbedded = false,
  onClose,
}: DesignPanelProps) => {
  const activeTab = signalEditorTab;
  const refPanel = useRef<HTMLDivElement>(null);
  const refContent = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isEmbedded || prefersReducedMotion()) return;
    refPanel.current?.animate(
      [{ clipPath: COLLAPSED_CLIP_PATH }, { clipPath: EXPANDED_CLIP_PATH }],
      {
        duration: HOVER_EDITOR_PANEL_OPEN_MS,
        easing: HOVER_EDITOR_WIDGET_EASING,
      },
    );
    refContent.current?.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: HOVER_EDITOR_PANEL_CONTENT_DELAY_MS,
      delay: HOVER_EDITOR_PANEL_CONTENT_DELAY_MS,
      easing: HOVER_EDITOR_WIDGET_EASING,
      fill: "backwards",
    });
  }, []);

  const closeWithMotion = () => {
    const panel = refPanel.current;
    if (!panel || isEmbedded || prefersReducedMotion()) {
      onClose();
      return;
    }
    refContent.current?.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: HOVER_EDITOR_PANEL_CONTENT_DELAY_MS / 2,
      fill: "forwards",
    });
    panel
      .animate([{ clipPath: EXPANDED_CLIP_PATH }, { clipPath: COLLAPSED_CLIP_PATH }], {
        duration: HOVER_EDITOR_PANEL_OPEN_MS,
        easing: HOVER_EDITOR_WIDGET_EASING,
        fill: "forwards",
      })
      .finished.then(onClose, onClose);
  };
  const copyFeedback = useSignal<string | null>(null);
  const selectedMedia = useSignal<string | null>(null);
  const selectedState = useSignal<string | null>(null);
  const chatInstruction = useSignal("");
  const isSendingChanges = useSignal(false);
  const editsVersion = signalStyleEditsVersion.value;
  // oxlint-disable-next-line react-hooks/exhaustive-deps
  const appliedStyles = useMemo(() => getAppliedStyles(element), [element, editsVersion]);
  const mediaConditions = useMemo(() => getMediaConditions(), []);
  const styleEdits = getStyleEdits();
  const insertedElements = getInsertedElements();
  const movedElements = getMovedElements();
  const changeCount = styleEdits.length + insertedElements.length + movedElements.length;
  const computedStyle = getComputedStyle(element);
  const editableElement = element instanceof HTMLElement ? element : null;
  const fontFamily = computedStyle.fontFamily.split(",")[0].replace(/["']/g, "").trim();
  const position = getPanelPosition(box);
  const scope = { media: selectedMedia.value, state: selectedState.value };
  const isSelectedMediaActive = selectedMedia.value
    ? window.matchMedia(selectedMedia.value).matches
    : true;

  useEffect(() => {
    if (!editableElement) return;
    return () => forceElementState(editableElement, null);
  }, [editableElement]);

  // Tokens like var(--text-xs) don't fit the fields and can't be dragged; show what they resolve to.
  const readDeclared = (property: string) => {
    const declaredValue = appliedStyles.longhands.get(property);
    return declaredValue && !declaredValue.includes("var(")
      ? declaredValue
      : computedStyle.getPropertyValue(property);
  };
  const readDeclaredOrAuto = (property: string) => {
    const declaredValue = appliedStyles.longhands.get(property);
    if (!declaredValue) return "auto";
    return declaredValue.includes("var(") ? computedStyle.getPropertyValue(property) : declaredValue;
  };
  const readComputedNumber = (property: string) =>
    Number.parseFloat(computedStyle.getPropertyValue(property)) || 0;

  const refPreviewOriginals = useRef(new Map<string, { value: string; priority: string }>());
  // Hover previews write straight to the inline style and put the original back; only a click becomes an edit.
  const previewProperty = (property: string) => (value: string | null) => {
    if (!editableElement) return;
    const previewOriginals = refPreviewOriginals.current;
    if (value === null) {
      const original = previewOriginals.get(property);
      if (!original) return;
      editableElement.style.setProperty(property, original.value, original.priority);
      if (!original.value) editableElement.style.removeProperty(property);
      previewOriginals.delete(property);
      return;
    }
    if (!previewOriginals.has(property)) {
      previewOriginals.set(property, {
        value: editableElement.style.getPropertyValue(property),
        priority: editableElement.style.getPropertyPriority(property),
      });
    }
    editableElement.style.setProperty(property, value, "important");
  };

  const editProperty = (property: string) => (value: string) => {
    if (editableElement) applyStyleEdit(editableElement, property, value, scope);
  };

  const editPosition = (axis: PositionAxis) => (value: string) => {
    const targetPosition = Number.parseFloat(value);
    if (!editableElement || Number.isNaN(targetPosition)) return;
    const currentTranslate = parseTranslate(editableElement.style.translate);
    const delta = targetPosition - (axis === "x" ? box.left : box.top);
    const nextTranslate =
      axis === "x"
        ? `${currentTranslate.x + delta}px ${currentTranslate.y}px`
        : `${currentTranslate.x}px ${currentTranslate.y + delta}px`;
    applyStyleEdit(editableElement, "translate", nextTranslate);
  };

  const selectState = (state: string | null) => {
    selectedState.value = state;
    if (editableElement) forceElementState(editableElement, state);
  };

  const showFeedback = (feedback: string) => {
    copyFeedback.value = feedback;
    setTimeout(() => {
      copyFeedback.value = null;
    }, COPY_FEEDBACK_DURATION_MS * 2);
  };

  const copyToClipboard = (text: string, feedback: string) => {
    navigator.clipboard.writeText(text).then(
      () => showFeedback(feedback),
      () => showFeedback("No se pudo copiar"),
    );
  };

  const buildChatPrompt = () => {
    const { selector, componentName } = getElementContext(element);
    const currentCss = appliedStyles.declarations
      .map((declaration) => `  ${declaration.property}: ${declaration.value};`)
      .join("\n");
    const pendingEdits = styleEdits.length
      ? `\n\nCambios que ya probé en el navegador:\n${formatEditsAsCss(styleEdits)}`
      : "";
    const componentLine = componentName ? ` que renderiza el componente <${componentName}>` : "";
    return `${chatInstruction.value.trim()}\n\nElemento: \`${selector}\`${componentLine}.\nCSS actual:\n\`\`\`css\n${selector} {\n${currentCss}\n}\n\`\`\`${pendingEdits}`;
  };

  const sendChangesToAgent = () => {
    isSendingChanges.value = true;
    sendEditorChanges(element, readSavedDestination(), chatInstruction.value)
      .then(
        () => showFeedback(`Enviado a ${getDestinationLabel(readSavedDestination())}`),
        () => showFeedback("No se pudo conectar con Agentation"),
      )
      .finally(() => {
        isSendingChanges.value = false;
      });
  };

  const convertUnit = (property: string) => (unit: string) =>
    editableElement ? convertLength(editableElement, property, unit) : "";

  const hasEditsFor = (matchesProperty: (property: string) => boolean) =>
    styleEdits.some((styleEdit) => styleEdit.element === element && matchesProperty(styleEdit.property));
  const toneFor = (property: string) => {
    if (hasEditsFor((editedProperty) => editedProperty === property)) return "lens-value-edited";
    const declaredValue = appliedStyles.longhands.get(property);
    return declaredValue && !isDefaultDeclaration({ property, value: declaredValue })
      ? "lens-value-declared"
      : "lens-value-default";
  };

  const renderSpacingHandles = (kind: "margin" | "padding") =>
    editableElement
      ? SPACING_SIDES.map((side) => (
          <SpacingHandle
            key={`${kind}-${side}`}
            element={editableElement}
            property={`${kind}-${side}`}
            side={side}
            kind={kind}
            declaredValue={readDeclared(`${kind}-${side}`)}
            onChange={editProperty(`${kind}-${side}`)}
          />
        ))
      : null;

  const renderLength = (property: string, readValue = readDeclared) => (
    <EditableValue
      value={readValue(property)}
      onChange={editProperty(property)}
      fallbackNumber={readComputedNumber(property)}
      units={property.startsWith("padding") ? SPACING_UNITS : LENGTH_UNITS}
      onUnitChange={convertUnit(property)}
      className={toneFor(property)}
    />
  );

  const backgroundSummary =
    isTransparentColor(computedStyle.backgroundColor) && computedStyle.backgroundImage === "none"
      ? "Transparente"
      : computedStyle.backgroundImage !== "none"
        ? "Imagen o degradado"
        : formatCssColor(computedStyle.backgroundColor);

  return (
    <div
      ref={refPanel}
      onPointerDown={keepDragInsidePanel}
      className={cn(
        "lens-dock lens-design-panel hover-editor-panel pointer-events-auto overflow-y-auto",
        isEmbedded ? "relative flex-1 w-full h-full" : "absolute is-floating",
      )}
      style={{
        "--dock-outline": HOVER_EDITOR_OUTLINE_COLOR,
        ...(isEmbedded ? {} : { ...position, width: HOVER_EDITOR_PANEL_WIDTH_PX, transition }),
      }}
    >
      <div ref={refContent}>
        <div data-panel-drag-area="" className="lens-design-head">
          <div className="lens-design-title" title={describeElement(element)}>
            {describeElement(element)}
          </div>
          <div className="lens-design-actions">
            <button
              type="button"
              title="Duplicar"
              aria-label="Duplicar"
              onClick={() => editableElement && duplicateElement(editableElement)}
              className="lens-dock-btn"
            >
              <Icon name="icon-duplicate" size={14} />
            </button>
            <button
              type="button"
              title="Pedir mockup a Claude"
              aria-label="Pedir mockup a Claude"
              onClick={() => {
                signalMockupRequestTarget.value = element;
              }}
              className="lens-dock-btn"
            >
              <Icon name="icon-images" size={14} />
            </button>
            <button
              type="button"
              title="Guardar en la galería"
              aria-label="Guardar en la galería"
              onClick={() => {
                signalSaveComponentTarget.value = element;
              }}
              className="lens-dock-btn"
            >
              <Icon name="icon-layers" size={14} />
            </button>
            <button
              type="button"
              title="Abrir como HTML"
              aria-label="Abrir como HTML"
              onClick={() => exportElementHtml(element)}
              className="lens-dock-btn"
            >
              <Icon name="icon-external-link" size={14} />
            </button>
            <button
              type="button"
              title="Eliminar (se puede restablecer)"
              aria-label="Eliminar"
              onClick={() => {
                if (!editableElement) return;
                applyStyleEdit(editableElement, "display", "none");
                closeWithMotion();
              }}
              className="lens-dock-btn"
            >
              <Icon name="icon-trash" size={14} />
            </button>
            <button type="button" title="Cerrar" aria-label="Cerrar" onClick={closeWithMotion} className="lens-dock-btn">
              <Icon name="icon-close" size={14} />
            </button>
          </div>
        </div>

        <div className="lens-design-tabs" role="tablist">
          {PANEL_TABS.map((panelTab) => (
            <button
              key={panelTab.id}
              type="button"
              role="tab"
              aria-selected={activeTab.value === panelTab.id}
              onClick={() => {
                activeTab.value = panelTab.id;
              }}
              className={cn(activeTab.value === panelTab.id && "is-on")}
            >
              {panelTab.label}
            </button>
          ))}
        </div>

        {activeTab.value === "design" && (
          <div>
            <StyleTemplateBar element={element} />
            <div className="lens-design-scope">
              <label>
                <span>Media</span>
                <b className={cn(!isSelectedMediaActive && "is-off")}>{selectedMedia.value ?? "Siempre"}</b>
                <Icon name="icon-chevron-right" size={12} className="rotate-90" />
                <select
                  value={selectedMedia.value ?? ""}
                  onChange={(event) => {
                    selectedMedia.value = event.currentTarget.value || null;
                  }}
                >
                  <option value="">Siempre</option>
                  {mediaConditions.map((mediaCondition) => (
                    <option key={mediaCondition} value={mediaCondition}>
                      {mediaCondition}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Estado</span>
                <b>{selectedState.value ?? "Ninguno"}</b>
                <Icon name="icon-chevron-right" size={12} className="rotate-90" />
                <select
                  value={selectedState.value ?? ""}
                  onChange={(event) => selectState(event.currentTarget.value || null)}
                >
                  <option value="">Ninguno</option>
                  {STATE_OPTIONS.map((stateOption) => (
                    <option key={stateOption} value={stateOption}>
                      {stateOption}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {!isSelectedMediaActive && (
              <div className="lens-design-note">Esta media no aplica al ancho actual: verás el cambio al llegar a ese ancho.</div>
            )}

            <div className="lens-design-box">
              <div className="lens-design-spacing">
                <span className="lens-design-spacing-label">Margen</span>
                {renderSpacingHandles("margin")}
                <div className="py-1">{renderLength("margin-top")}</div>
                <div className="flex items-center gap-2">
                  <div className="w-14">{renderLength("margin-left")}</div>
                  <div className="lens-design-padding">
                    {renderSpacingHandles("padding")}
                    <div className="py-1">{renderLength("padding-top")}</div>
                    <div className="flex items-center justify-between">
                      {renderLength("padding-left")}
                      <span className="lens-design-spacing-label is-inner">Relleno</span>
                      {renderLength("padding-right")}
                    </div>
                    <div className="py-1">{renderLength("padding-bottom")}</div>
                  </div>
                  <div className="w-14">{renderLength("margin-right")}</div>
                </div>
                <div className="py-1">{renderLength("margin-bottom")}</div>
              </div>
              <SpacingPresets editProperty={editProperty} />

              <div className="lens-design-grid">
                <Field label="X" title="Posición horizontal">
                  <EditableValue value={`${formatNumber(box.left)}px`} onChange={editPosition("x")} className={toneFor("translate")} />
                </Field>
                <Field label="Y" title="Posición vertical">
                  <EditableValue value={`${formatNumber(box.top)}px`} onChange={editPosition("y")} className={toneFor("translate")} />
                </Field>
                <Field label={<Icon name="icon-rotate" size={12} />} title="Rotación">
                  <EditableValue
                    value={computedStyle.rotate === "none" ? "0deg" : computedStyle.rotate}
                    onChange={editProperty("rotate")}
                    defaultUnit="deg"
                    className={toneFor("rotate")}
                  />
                </Field>
                <Field label="An" title="Ancho">{renderLength("width", readDeclaredOrAuto)}</Field>
                <Field label="Al" title="Alto">{renderLength("height", readDeclaredOrAuto)}</Field>
                <Field label={<Icon name="icon-radius" size={12} />} title="Radio de las esquinas">
                  <EditableValue
                    value={readDeclared("border-top-left-radius")}
                    onChange={editProperty("border-radius")}
                    units={SPACING_UNITS}
                    onUnitChange={convertUnit("border-top-left-radius")}
                    min={0}
                    className={toneFor("border-top-left-radius")}
                  />
                </Field>
              </div>

              <div role="radiogroup" aria-label="Posición" className="lens-design-segmented">
                {POSITION_OPTIONS.map((positionOption) => {
                  const isSelected = computedStyle.position === positionOption;
                  return (
                    <button
                      key={positionOption}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => editProperty("position")(positionOption)}
                      className={cn(isSelected && "is-on")}
                    >
                      {positionOption}
                    </button>
                  );
                })}
              </div>
              {computedStyle.position !== "static" && (
                <div className="lens-design-grid is-four">
                  {POSITION_OFFSETS.map((positionOffset) => (
                    <Field key={positionOffset.property} label={positionOffset.label} title={positionOffset.property}>
                      {renderLength(positionOffset.property, readDeclaredOrAuto)}
                    </Field>
                  ))}
                  <Field label="Z" title="z-index">
                    <EditableValue
                      value={computedStyle.zIndex}
                      onChange={editProperty("z-index")}
                      defaultUnit=""
                      className={toneFor("z-index")}
                    />
                  </Field>
                </div>
              )}
            </div>

            <Section
              title="Tamaño"
              summary={`${readDeclaredOrAuto("width")} × ${readDeclaredOrAuto("height")}`}
              hasChanges={hasEditsFor((property) => /^(min-|max-)?(width|height)$|^aspect-ratio$/.test(property))}
            >
              <SizeSection
                readDeclared={readDeclared}
                readComputedNumber={readComputedNumber}
                editProperty={editProperty}
                previewProperty={previewProperty}
              />
            </Section>

            <Section
              title="Radio"
              summary={computedStyle.borderTopLeftRadius}
              hasChanges={hasEditsFor((property) => property.includes("radius"))}
            >
              <RadiusSection computedStyle={computedStyle} editProperty={editProperty} />
            </Section>

            <Section
              title="Tipografía"
              summary={`${fontFamily} ${computedStyle.fontSize}`}
              hasChanges={hasEditsFor((property) => /^(font|line-height|letter-spacing|text-(?!shadow)|color$|word-|white-space)/.test(property))}
            >
              <TypographySection
                computedStyle={computedStyle}
                readDeclared={readDeclared}
                readComputedNumber={readComputedNumber}
                editProperty={editProperty}
                convertUnit={convertUnit}
                previewProperty={previewProperty}
              />
            </Section>

            <Section
              title="Sombra del texto"
              summary={computedStyle.textShadow === "none" ? "Ninguna" : "Con sombra"}
              hasChanges={hasEditsFor((property) => property === "text-shadow")}
            >
              <TextShadowSection
                key={getElementKey(element)}
                textShadow={computedStyle.textShadow}
                onChange={editProperty("text-shadow")}
              />
            </Section>

            <Section
              title="Fondo"
              summary={backgroundSummary}
              swatch={computedStyle.backgroundImage === "none" ? computedStyle.backgroundColor : undefined}
              hasChanges={hasEditsFor((property) => property.startsWith("background") || property === "opacity")}
            >
              <div className="flex flex-col gap-2">
                <Field label="●" title="Color de fondo">
                  <ColorField
                    value={computedStyle.backgroundColor}
                    onChange={editProperty("background-color")}
                  />
                </Field>
                {isTransparentColor(computedStyle.backgroundColor) &&
                  computedStyle.backgroundImage === "none" && <InheritedBackground element={element} />}
                <Field label="α" title="Opacidad">
                  <EditableValue
                    value={computedStyle.opacity}
                    onChange={editProperty("opacity")}
                    defaultUnit=""
                    step={0.05}
                    min={0}
                    max={1}
                    className={toneFor("opacity")}
                  />
                </Field>
              </div>
              <div className="pt-3">
                <BackgroundSection
                  key={getElementKey(element)}
                  backgroundImage={computedStyle.backgroundImage}
                  backgroundBlendMode={computedStyle.backgroundBlendMode}
                  onImageChange={editProperty("background-image")}
                  onBlendModeChange={editProperty("background-blend-mode")}
                  onColorChange={editProperty("background-color")}
                />
              </div>
            </Section>

            <Section
              title="Borde"
              summary={
                computedStyle.borderTopStyle === "none" || computedStyle.borderTopWidth === "0px"
                  ? "Sin borde"
                  : `${computedStyle.borderTopWidth} ${computedStyle.borderTopStyle}`
              }
              hasChanges={hasEditsFor((property) => /^border-(width|style|color)$|^border-(top|right|bottom|left)-(width|style|color)$/.test(property))}
            >
              <div className="grid grid-cols-2 gap-x-2 gap-y-2">
                <Field label="An" title="Grosor">
                  <EditableValue
                    value={computedStyle.borderTopWidth}
                    onChange={editProperty("border-width")}
                    min={0}
                    className={toneFor("border-top-width")}
                  />
                </Field>
                <Field label="Es" title="Estilo">
                  <CycleField
                    value={computedStyle.borderTopStyle}
                    options={BORDER_STYLE_VALUES}
                    onChange={editProperty("border-style")}
                  />
                </Field>
                <Field label="●" title="Color del borde">
                  <ColorField
                    value={computedStyle.borderTopColor}
                    onChange={editProperty("border-color")}
                  />
                </Field>
              </div>
            </Section>

            <Section
              title="Sombra"
              summary={computedStyle.boxShadow === "none" ? "Ninguna" : "Con sombra"}
              hasChanges={hasEditsFor((property) => property === "box-shadow")}
            >
              <BoxShadowSection
                key={getElementKey(element)}
                boxShadow={computedStyle.boxShadow}
                onChange={editProperty("box-shadow")}
              />
            </Section>

            <Section
              title="Filtros"
              summary={computedStyle.filter === "none" ? "Ninguno" : computedStyle.filter}
              hasChanges={hasEditsFor((property) => property === "filter")}
            >
              <FilterSliders filter={computedStyle.filter} onChange={editProperty("filter")} />
            </Section>
          </div>
        )}

        {activeTab.value === "code" && (
          <div className="px-4 py-3">
            {editableElement && (
              <CodeEditor
                key={getElementKey(element)}
                element={editableElement}
                appliedStyles={appliedStyles}
              />
            )}
            <details className="mt-4 group">
              <summary className="flex items-center gap-1.5 cursor-pointer list-none text-[#a3a3a3] hover:text-white">
                <Icon
                  name="icon-chevron-right"
                  size={11}
                  className="transition-transform group-open:rotate-90"
                />
                Reglas de origen
              </summary>
              <div className="mt-3">
                <CodeRules matchedRules={appliedStyles.matchedRules} />
              </div>
            </details>
          </div>
        )}

        {activeTab.value === "html" && (
          <div className="px-4 py-3 font-mono text-[11.5px] leading-[1.7]">
            <div className="mb-1 font-sans text-[#a3a3a3]">Estructura</div>
            {getAncestors(element).map((ancestor, depth) => (
              <button
                key={`ancestor-${depth}`}
                type="button"
                onClick={() => editorCommands.selectElement(ancestor)}
                className="block w-full truncate text-left text-white/50 hover:text-white"
                style={{ paddingLeft: depth * TREE_INDENT_PX }}
              >
                {describeElement(ancestor)}
              </button>
            ))}
            <div
              className="truncate font-semibold text-[var(--dock-outline)]"
              style={{ paddingLeft: getAncestors(element).length * TREE_INDENT_PX }}
            >
              ↳ {describeElement(element)}
            </div>
            {Array.from(element.children)
              .slice(0, MAX_TREE_CHILDREN)
              .map((child, childIndex) => (
                <button
                  key={`child-${childIndex}`}
                  type="button"
                  onClick={() => editorCommands.selectElement(child)}
                  className="block w-full truncate text-left text-white/70 hover:text-white"
                  style={{ paddingLeft: (getAncestors(element).length + 1) * TREE_INDENT_PX }}
                >
                  {describeElement(child)}
                </button>
              ))}
            <div className="mt-3 font-sans text-[#a3a3a3]">Atributos</div>
          </div>
        )}
        {activeTab.value === "html" && (
          <div className="px-4 pb-3 font-mono text-[11.5px] leading-[1.7] break-words">
            {getPageAttributes(element).map((attribute) => (
              <div key={attribute.name}>
                <span className="text-[#a3a3a3]">{attribute.name}</span>="{attribute.value}"
              </div>
            ))}
          </div>
        )}

        {activeTab.value === "chat" && (
          <div className="flex flex-col gap-2 px-4 py-3">
            <textarea
              value={chatInstruction.value}
              onInput={(event) => {
                chatInstruction.value = event.currentTarget.value;
              }}
              onKeyDown={(event) => event.stopPropagation()}
              placeholder="Describe el cambio, por ejemplo: hazlo más compacto y con el texto a la izquierda"
              rows={4}
              className="w-full px-3 py-2.5 rounded-xl bg-white/[0.04] text-white outline-none resize-none placeholder:text-white/40 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)] focus:shadow-[inset_0_0_0_1px_#c6f432]"
            />
            <button
              type="button"
              disabled={!chatInstruction.value.trim()}
              onClick={() => copyToClipboard(buildChatPrompt(), "Prompt copiado")}
              className="lens-dock-action disabled:opacity-40"
            >
              Copiar prompt con el contexto del elemento
            </button>
            <div className="text-[#a3a3a3]">
              Incluye el selector, el componente de React, el CSS actual y los cambios que probaste.
            </div>
          </div>
        )}

        {(changeCount > 0 || copyFeedback.value) && (
          <div className="lens-design-foot">
            <div className="lens-design-foot-head">
              {changeCount > 0 && (
                <b>
                  <i className="lens-design-dot" />
                  {changeCount} {changeCount === 1 ? "cambio" : "cambios"}
                </b>
              )}
              {copyFeedback.value && <span className="lens-design-feedback">{copyFeedback.value}</span>}
            </div>
            {changeCount > 0 && (
              <div className="lens-design-foot-actions">
                <button
                  type="button"
                  disabled={isSendingChanges.value || styleEdits.length === 0}
                  onClick={sendChangesToAgent}
                  className="lens-dock-action is-pri disabled:opacity-40"
                >
                  <Icon name="icon-send" size={12} />
                  {isSendingChanges.value ? "Enviando…" : `Enviar a ${getDestinationLabel(readSavedDestination())}`}
                </button>
                <button
                  type="button"
                  onClick={() => copyToClipboard(formatEditsAsCss(styleEdits), "CSS copiado")}
                  className="lens-dock-action"
                >
                  Copiar CSS
                </button>
                <button
                  type="button"
                  onClick={() =>
                    copyToClipboard(
                      formatEditsAsPrompt(styleEdits, insertedElements, movedElements),
                      "Prompt copiado",
                    )
                  }
                  className="lens-dock-action"
                >
                  Copiar para IA
                </button>
                <button type="button" onClick={resetStyleEdits} className="lens-dock-action is-quiet">
                  Restablecer
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
